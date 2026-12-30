"""Tareas de la ingesta: planificar el día y ejecutar las lecturas pendientes. Todo sale de CQranking.

Horario (hora de Madrid):
  00:00           plan_day(): horas de hoy y mañana, cierre de inscripciones y tareas del día; vuelve a pedir lo que
                  siga sin puntuar de los últimos días
  cuando toca     tick(): ejecuta las tareas pendientes
                    · lineup     → a la salida de la 1.ª etapa: alineación automática, si ya hay lista de salida.
                                   CQranking no la publica antes de la carrera: si no se cargó a mano, sale del primer
                                   resultado y las alineaciones se hacen entonces
                    · results    → 30 min después de la llegada estimada: resultados + puntos (reintenta cada hora)
                    · recheck    → 12 horas después de cargarlos: si algo se corrigió, se recalcula
  lunes 03:00     equipos y plantillas
  lunes 03:30     calendario
"""
from __future__ import annotations

import datetime as dt
import json
import logging
import os
import smtplib
import urllib.request
from email.message import EmailMessage

from . import cq_results, cqranking, sources, store
from .tz import MADRID

log = logging.getLogger("ingest.jobs")

AVG_SPEED_KMH = 42                         # perfil desconocido
FINISH_MARGIN = dt.timedelta(minutes=15)
RESULTS_DELAY = dt.timedelta(minutes=30)
RESULTS_RETRY, RESULTS_ATTEMPTS = dt.timedelta(hours=1), 12
RECHECK_AFTER = dt.timedelta(hours=12)     # relectura de los resultados cargados, por si hubo correcciones
SWEEP_DAYS = 7                             # días atrás en los que se sigue buscando lo que falte
DEFAULT_START = dt.time(12, 0)
DEFAULT_DISTANCE = 170.0


class NotReady(RuntimeError):
    """CQranking aún no tiene los resultados."""


# --------------------------------------------------------------------------- avisos
def notify(subject: str, body: str) -> None:
    """Aviso de fallos: email (SMTP_HOST, SMTP_USER, SMTP_PASSWORD, ALERT_EMAIL) y/o webhook (ALERT_WEBHOOK)."""
    log.error("%s — %s", subject, body)
    if os.environ.get("ALERT_WEBHOOK"):
        try:
            req = urllib.request.Request(os.environ["ALERT_WEBHOOK"],
                                         # "text" para Slack y similares; "content" para Discord (2000 caracteres como mucho)
                                         data=json.dumps({"text": f"{subject}\n{body}",
                                                          "content": f"{subject}\n{body}"[:1900]}).encode(),
                                         headers={"Content-Type": "application/json", "User-Agent": "cyclonomy-ingesta"})
            urllib.request.urlopen(req, timeout=10)
        except Exception as exc:  # el aviso nunca debe tumbar la ingesta
            log.warning("No se pudo enviar el webhook: %s", exc)
    if os.environ.get("SMTP_HOST") and os.environ.get("ALERT_EMAIL"):
        try:
            msg = EmailMessage()
            msg["Subject"], msg["To"] = f"[cyclonomy] {subject}", os.environ["ALERT_EMAIL"]
            msg["From"] = os.environ.get("SMTP_FROM", os.environ.get("SMTP_USER", "ingesta@localhost"))
            msg.set_content(body)
            with smtplib.SMTP(os.environ["SMTP_HOST"], int(os.environ.get("SMTP_PORT", "587")), timeout=20) as s:
                s.starttls()
                if os.environ.get("SMTP_USER"):
                    s.login(os.environ["SMTP_USER"], os.environ.get("SMTP_PASSWORD", ""))
                s.send_message(msg)
        except Exception as exc:
            log.warning("No se pudo enviar el email: %s", exc)


# --------------------------------------------------------------------------- cargas
def load_teams(db, season: int, points_year: int | None = None, seed_values: bool = False) -> dict:
    """WorldTeams y ProTeams con sus ciclistas y los puntos PCS de points_year (por defecto, season-1)."""
    teams = sources.fetch_teams(season)
    points = sources.fetch_season_points(points_year or season - 1)
    seen = []
    for t in teams:
        team_id = store.upsert_team(db, t["slug"], t["name"], t["level"], season)
        for r in t["riders"]:
            store.upsert_rider(db, r["slug"], r["name"], team_id, r.get("nationality"),
                               points=int(round(points.get(r["slug"], 0))))
            seen.append(r["slug"])
    inactive = store.deactivate_missing(db, seen)
    removed = store.delete_stale_teams(db, season, [t["slug"] for t in teams])
    if seed_values:
        db.execute("select public.seed_initial_values()")
        new = 0
    else:
        new = store.value_new_riders(db)
        db.execute("select public.relink_results()")   # sus resultados de antes de entrar en el juego
    summary = dict(teams=len(teams), riders=len(set(seen)), inactive=inactive, removed_teams=removed, new_valued=new)
    log.info("Equipos cargados: %s", summary)
    return summary


def load_calendar(db, season: int, from_date: dt.date | None = None) -> dict:
    races = sources.fetch_calendar(season, from_date=from_date)
    n_races = n_stages = skipped = 0
    for r in races:
        race_id = store.upsert_race(db, r, season)
        if race_id is None:
            skipped += 1
            continue
        n_races += 1
        for s in r["stages"]:
            store.upsert_stage(db, race_id, s)
            n_stages += 1
    summary = dict(races=n_races, stages=n_stages, skipped=skipped)
    log.info("Calendario cargado: %s", summary)
    return summary


# --------------------------------------------------------------------------- planificación diaria
def madrid_now(now: dt.datetime | None = None) -> dt.datetime:
    return (now or dt.datetime.now(dt.timezone.utc)).astimezone(MADRID)


def game_now(db) -> dt.datetime:
    """Hora del juego (public.app_now()): la real o la de la fecha simulada para probar con temporadas pasadas."""
    return db.scalar("select public.app_now()")


def estimate(stage_date: dt.date, distance_km: float | None) -> tuple:
    """Salida por defecto y llegada estimada: la distancia a la velocidad media, más un margen."""
    start = dt.datetime.combine(stage_date, DEFAULT_START, tzinfo=MADRID)
    return start, start + dt.timedelta(hours=(distance_km or DEFAULT_DISTANCE) / AVG_SPEED_KMH) + FINISH_MARGIN


def plan_day(db, now: dt.datetime | None = None) -> int:
    """Crea las tareas de hoy y mañana. Las horas ya puestas (a mano, desde administración) se respetan; si no hay,
    las de por defecto."""
    now = madrid_now(now or game_now(db))
    today = now.date()
    rows = db.fetchall(
        "select s.id, s.number, s.date, s.distance_km, s.start_at, s.est_finish_at, r.id, "
        "       (select min(x.number) from public.stage x where x.race_id = r.id) "
        "from public.stage s join public.race r on r.id = s.race_id "
        "where s.date between %s and %s and s.status <> 'scored' order by s.date", (today, today + dt.timedelta(days=1)))
    for stage_id, number, date, dist, start, finish, race_id, first in rows:
        distance = float(dist) if dist else None
        if not start or not finish or madrid_now(start).date() != date:   # sin hora, o la etapa cambió de día
            start, finish = estimate(date, distance)
            store.update_stage_times(db, stage_id, start, finish, distance)
        if number == first:
            store.set_entries_close(db, race_id, start)
            store.create_task(db, "lineup", race_id, None, start, 3, dt.timedelta(minutes=10))
        if finish + RESULTS_DELAY > now:                   # lo ya corrido lo recoge la búsqueda de abajo
            store.create_task(db, "results", race_id, stage_id, finish + RESULTS_DELAY, RESULTS_ATTEMPTS, RESULTS_RETRY)

    # lo que sigue sin puntuar de los últimos días: un intento más en cada plan
    late = db.fetchall(
        "select r.id, s.id from public.stage s join public.race r on r.id = s.race_id "
        "where s.status <> 'scored' and s.date between %s and %s and coalesce(s.est_finish_at, s.date + 1) + %s < %s "
        "  and not exists (select 1 from public.ingest_task t where t.stage_id = s.id and t.kind = 'results' "
        "                  and t.status = 'pending')", (today - dt.timedelta(days=SWEEP_DAYS), today, RESULTS_DELAY, now))
    for race_id, stage_id in late:
        store.create_task(db, "results", race_id, stage_id, now, 1, RESULTS_RETRY)
    log.info("Plan del %s: %s etapas; %s atrasadas", today, len(rows), len(late))
    return len(rows)


# --------------------------------------------------------------------------- ejecución de tareas
def run_task(db, task: dict) -> str:
    race_id, stage_id, season = task["race_id"], task["stage_id"], task["season"]
    if task["kind"] in ("startlist", "lineup"):
        if not db.scalar("select exists (select 1 from public.startlist where race_id = %s)", (race_id,)):
            return "sin lista de salida: saldrá del primer resultado"
        n = db.scalar("select public.auto_lineup(%s)", (race_id,))
        return f"alineaciones automáticas: {n} equipos"

    scored = db.scalar("select status = 'scored' from public.stage where id = %s", (stage_id,))
    if task["kind"] == "results":
        if scored:                                         # cargada a mano mientras tanto
            return "ya estaba puntuada"
        res = cq_results.load_results(db, season, write=True, stage_id=stage_id)
        if res["missing_races"]:
            raise NotReady("CQranking no tiene la carrera")
        if not res.get("scored"):
            raise NotReady("resultados aún sin publicar")
        store.create_task(db, "recheck", race_id, stage_id, madrid_now(game_now(db)) + RECHECK_AFTER, 3,
                          dt.timedelta(hours=6))
        return "resultados cargados; puntos calculados"

    # recheck
    msg = cq_results.recheck_stage(db, season, stage_id) if scored else "sin puntuar: nada que releer"
    if msg is None:
        raise NotReady("no se pudieron releer los resultados")
    return msg


def tick(db, now: dt.datetime | None = None) -> list[str]:
    now = madrid_now(now or game_now(db))
    cqranking.forget_pages()
    out = []
    for task in store.due_tasks(db, now):
        label = f"{task['kind']} {task['slug']} {task['season']}" + (
            f" etapa {task['number']}" if task["stage_id"] else "")
        try:
            msg = run_task(db, task)
            store.finish_task(db, task["id"])
            out.append(f"OK {label}: {msg}")
        except Exception as exc:
            status = store.retry_task(db, task, f"{type(exc).__name__}: {exc}", now)
            out.append(f"{'FALLO' if status == 'failed' else 'REINTENTO'} {label}: {exc}")
            attempts = task["attempts"] + 1
            # las búsquedas de lo atrasado (un solo intento) no avisan: se repiten en cada plan
            if (status == "failed" and task["max_attempts"] > 1) or (attempts == 2 and not isinstance(exc, NotReady)):
                notify(f"La ingesta falla: {label}",
                       f"Intento {attempts} de {task['max_attempts']}: {exc}\n"
                       "Si CQranking no los publica, carga los datos a mano desde la pantalla de administración.")
    for line in out:
        log.info(line)
    return out
