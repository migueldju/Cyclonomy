"""Resultados de las etapas pendientes desde CQranking.

Por cada carrera con etapas ya corridas y sin puntuar:
  · la lista de salida, si falta, sale de todas las etapas y clasificaciones publicadas (también los que abandonan),
    y con ella se hacen las alineaciones automáticas que falten;
  · cada etapa: su clasificación y, en las vueltas, el líder de la general tras la etapa (la fila «leader»); en la
    última, además, la general, la de puntos y la de la montaña finales;
  · y se puntúa, etapa a etapa y por orden de fecha.

    /men/asp/gen/tour.asp?tourid={id}    etapas de una vuelta, con el enlace a cada resultado
    /men/asp/gen/race.asp?raceid={id}    resultado de una etapa, una clásica o una clasificación final
"""
from __future__ import annotations

import logging
import re

from . import store
from .cqranking import (LEVELS, _cells, get, match_races, match_riders, normalize, parse_calendar, parse_team,
                        parse_team_list, slugify, split_name)

log = logging.getLogger("ingest.cq_results")

TEAMS_AGE_H = 24 * 7                                       # las plantillas valen una semana
_FINALS = {"general classification": "gc", "points classification": "points", "mountains classification": "kom"}


def parse_tour_races(page: str) -> dict:
    """Enlaces de una vuelta: {número de etapa: raceid} (el prólogo es la 0) y {gc|points|kom: raceid}."""
    stages, finals = {}, {}
    for row in re.findall(r"<tr[^>]*>(.*?)</tr>", page, re.S):
        link = re.search(r"race\.asp\?raceid=(\d+)", row, re.I)
        if not link:
            continue
        label = " ".join(c for c in _cells(row) if c)
        m = re.search(r"\b(Prologue|Stage\s+(\d+))\b", label, re.I)
        if m:
            stages[0 if m.group(1).lower().startswith("prologue") else int(m.group(2))] = int(link.group(1))
            continue
        for text, kind in _FINALS.items():
            if text in label.lower():
                finals[kind] = int(link.group(1))
    return {"stages": stages, "finals": finals}


def is_ttt(page: str) -> bool:
    """¿El resultado es de una contrarreloj por equipos? (lo dice el título de la página)."""
    title = re.search(r"<title>(.*?)</title>", page, re.S | re.I)
    return bool(title and re.search(r"T\.\s?T\.\s?T\b|team time trial", title.group(1), re.I))


def parse_ttt(page: str, team_of: dict[int, str] | None = None) -> list[dict]:
    """Como parse_result, en una contrarreloj por equipos: cada corredor lleva el puesto de su equipo. La página trae
    una fila por equipo con su puesto, debajo el primero o los primeros en llegar (sin equipo) y, al final, el resto
    de corredores con un guion en vez del puesto y el código de su equipo. A veces la fila del equipo enlaza a su
    filial: entonces vale el equipo de sus corredores según las plantillas (team_of: {cq_id: código})."""
    places, out, current = {}, [], None
    for row in re.findall(r"<tr[^>]*>(.*?)</tr>", page, re.S):
        riders = re.findall(r"riderid=(\d+)[^>]*>(.*?)</a>", row, re.I | re.S)
        code = re.search(r"teamcode=([A-Z0-9]+)", row, re.I)
        cells = [c for c in _cells(row) if c]
        if not riders:
            if code and cells and re.fullmatch(r"\d+\.", cells[0]):
                current = code.group(1).upper()
                places[current] = int(cells[0].rstrip("."))
            continue
        first = cells[0].rstrip(".") if cells else ""
        if code:                                           # líder, resto de corredores y retirados
            status = None if first == "-" else first.lower() if first.lower() == "leader" else first.upper()
            team = code.group(1).upper()
        elif current:
            status, team = None, current
        else:
            continue
        for rid, name in riders:
            out.append(dict(pos=None, status=status, cq_id=int(rid), name=" ".join(re.sub(r"<[^>]+>", "", name).split()),
                            team=team, dash=bool(code) and first == "-"))
    with_dash = {x["team"] for x in out if x["dash"]}
    for x in [x for x in out if not x["dash"] and x["status"] is None and x["team"] not in with_dash]:
        real = (team_of or {}).get(x["cq_id"])
        if real in with_dash and real not in places:
            places[real] = places[x["team"]]
    for x in out:
        real = (team_of or {}).get(x["cq_id"])
        if x["team"] not in with_dash and real in with_dash:
            x["team"] = real
        if x["status"] is None:
            x["pos"] = places.get(x["team"])
        del x["dash"]
    return sorted(out, key=lambda x: (x["status"] != "leader", x["pos"] or 999))


def parse_result(page: str, team_of: dict[int, str] | None = None) -> list[dict]:
    """Filas de un resultado: [{pos (None si no terminó), status (leader, DNF, DNS…), cq_id, name, team}]."""
    if is_ttt(page):
        return parse_ttt(page, team_of)
    out = []
    for row in re.findall(r"<tr[^>]*>(.*?)</tr>", page, re.S):
        rid = re.search(r"riderid=(\d+)", row, re.I)
        if not rid:
            continue
        cells = [c for c in _cells(row) if c]
        if len(cells) < 2:
            continue
        first = cells[0].rstrip(".")
        pos = int(first) if first.isdigit() else None
        status = None if pos else first.lower() if first.lower() == "leader" else first.upper()
        name = cells[1]
        team = cells[2] if len(cells) > 2 and re.fullmatch(r"[A-Z0-9]{2,4}", cells[2]) else None
        out.append(dict(pos=pos, status=status, cq_id=int(rid.group(1)), name=name, team=team))
    return out


class Riders:
    """Del corredor de CQranking al slug del juego. Primero por su identificador de CQranking: las plantillas de los
    equipos traen la fecha de nacimiento y con ella se empareja como en la carga de equipos (match_riders). Si no
    está en ninguna plantilla, por el nombre (sin tildes ni orden) y, si tampoco, un slug sacado del nombre (no está
    en el juego: solo se enseña)."""

    def __init__(self, db, years: list[int]):
        self.db, self.years = db, years
        self.by_cq: dict[int, str] = {}
        self.team_by_cq: dict[int, str] = {}
        self.by_words: dict[frozenset, list[str]] = {}
        self.unknown: set[str] = set()
        self._loaded = False

    def _load(self) -> None:
        """Las plantillas se leen al buscar el primer corredor: si aún no hay resultados, no hacen falta."""
        self._loaded = True
        for year in self.years:
            listed = parse_team_list(get(f"cqRankingTeam.asp?year={year}", TEAMS_AGE_H))
            store.set_team_countries(self.db, listed)
            for t in listed:
                if t["category"] not in LEVELS:
                    continue
                page = get(f"team.asp?year={year}&teamcode={t['code']}", TEAMS_AGE_H)
                for r in match_riders(self.db, parse_team(page)):
                    self.team_by_cq.setdefault(r["cq_id"], t["code"])
                    if r["known"]:
                        self.by_cq.setdefault(r["cq_id"], r["slug"])
        for slug, name in self.db.fetchall("select pcs_slug, name from public.rider"):
            self.by_words.setdefault(frozenset(normalize(name).split()), []).append(slug)

    def teams(self) -> dict[int, str]:
        """{cq_id: código de su equipo}, de las plantillas (primero las de la temporada)."""
        if not self._loaded:
            self._load()
        return self.team_by_cq

    def display(self, cq_name: str) -> str:
        given, surname = split_name(cq_name)
        return f"{given} {surname}".strip()

    def slug(self, cq_id: int, cq_name: str) -> str:
        if not self._loaded:
            self._load()
        if cq_id in self.by_cq:
            return self.by_cq[cq_id]
        name = self.display(cq_name)
        hits = self.by_words.get(frozenset(normalize(name).split()), [])
        if len(hits) == 1:
            return hits[0]
        self.unknown.add(name)
        return slugify(name)


def pending_races(db, season: int, stage_id: int | None = None) -> list[dict]:
    """Carreras de la temporada con etapas ya corridas (las de hoy, pasada la llegada prevista) y sin puntuar.
    Con stage_id, solo esa etapa, esté como esté."""
    rows = db.fetchall(
        "select r.id, r.pcs_slug, r.name, r.start_date, r.end_date, r.is_stage_race, r.auto_lineup_done, "
        "       (select count(*) from public.startlist_rider x where x.race_id = r.id), "
        "       (select count(*) from public.startlist x where x.race_id = r.id), "
        "       s.id, s.number, s.date, s.number = (select max(z.number) from public.stage z where z.race_id = r.id) "
        "from public.stage s join public.race r on r.id = s.race_id "
        "where r.season = %s and case when %s::bigint is not null then s.id = %s::bigint else s.status <> 'scored' "
        "  and (s.date < (public.app_now() at time zone 'Europe/Madrid')::date or s.est_finish_at < public.app_now()) end "
        "order by s.date, r.id, s.number", (season, stage_id, stage_id))
    races: dict[int, dict] = {}
    for rid, slug, name, sd, ed, sr, done, n_full, n_sl, sid, num, date, last in rows:
        r = races.setdefault(rid, dict(id=rid, slug=slug, name=name, start_date=sd, end_date=ed, is_stage_race=sr,
                                       lineup_done=done, has_full=n_full > 0, has_startlist=n_sl > 0, stages=[]))
        r["stages"].append(dict(id=sid, number=num, date=date, last=last))
    return list(races.values())


def cq_races(db, races: list[dict], season: int) -> dict[str, dict]:
    """Las carreras en el calendario de CQranking, por el slug del juego."""
    months = sorted({(d.year, d.month) for r in races for d in (r["start_date"], r["end_date"])})
    cal = [c for y, m in months for c in parse_calendar(get(f"RaceCal.asp?year={y}&month={m}"), y)
           if c["start_date"] and c["uci_class"]]
    by_slug: dict[str, dict] = {}
    for c in match_races(db, cal, season):
        if c["known"]:
            by_slug.setdefault(c["slug"], c)
    return by_slug


def race_links(race: dict, c: dict | None) -> dict | None:
    """Enlaces a los resultados de la carrera (como parse_tour_races), o None si CQranking no la tiene."""
    if not c or (race["is_stage_race"] and not c["tour_id"]):
        return None
    if race["is_stage_race"]:
        return parse_tour_races(get(f"tour.asp?tourid={c['tour_id']}"))
    return {"stages": {1: c["cq_id"]}, "finals": {}}


def race_startlist(links: dict, riders: Riders, teams: dict[str, str]) -> list[dict]:
    """Lista de salida: todos los que salen en alguna etapa o clasificación ya publicada. La primera etapa no basta:
    en las carreras menores CQranking solo enseña los primeros puestos de cada etapa."""
    out: dict[str, dict] = {}
    pages = [links["stages"][n] for n in sorted(links["stages"])] + [links["finals"][k] for k in sorted(links["finals"])]
    for raceid in pages:
        rows = parse_result(get(f"race.asp?raceid={raceid}"), riders.teams())
        if not any(x["pos"] for x in rows):
            continue
        for x in rows:
            slug = riders.slug(x["cq_id"], x["name"])
            team = teams.get(x["team"] or "", x["team"] or "")
            if slug in out:
                out[slug]["team"] = out[slug]["team"] or team
            elif x["status"] != "DNS" or raceid != pages[0]:   # quien no toma la salida el primer día no corre
                out[slug] = dict(slug=slug, name=riders.display(x["name"]), nationality=None, bib=None, team=team)
    return list(out.values())


def stage_results(race: dict, st: dict, links: dict, riders: Riders) -> dict[str, list[tuple[str, int]]] | None:
    """Clasificaciones de una etapa, o None si aún no están. La última de una vuelta espera a la general final."""
    raceid = links["stages"].get(st["number"])
    page = get(f"race.asp?raceid={raceid}") if raceid else ""
    rows = parse_result(page, riders.teams() if is_ttt(page) else None)
    ranked = [x for x in rows if x["pos"]]
    if not ranked:
        return None
    st["ttt"] = is_ttt(page)
    finals = {}
    if race["is_stage_race"] and st["last"]:
        for kind, fid in links["finals"].items():
            finals[kind] = [x for x in parse_result(get(f"race.asp?raceid={fid}")) if x["pos"]]
        if not finals.get("gc"):
            return None
    res = {"stage": [(riders.slug(x["cq_id"], x["name"]), x["pos"]) for x in ranked]}
    for kind, fin in finals.items():
        if fin:
            res[kind] = [(riders.slug(x["cq_id"], x["name"]), x["pos"]) for x in fin]
    if race["is_stage_race"] and "gc" not in res:
        # líder tras la etapa; en la primera, si no viene, el ganador
        leader = next((x for x in rows if x["status"] == "leader"), None)
        if leader or st["number"] == min(links["stages"]):
            res["gc"] = [(riders.slug((leader or ranked[0])["cq_id"], (leader or ranked[0])["name"]), 1)]
    return res


def merge_results(stored: dict[str, list], fresh: dict[str, list]) -> dict[str, list]:
    """Al releer, cada clasificación nueva sustituye a la guardada salvo que traiga menos puestos (p. ej. solo el líder
    cuando a mano se cargó la general entera). Las que CQranking no tiene se conservan."""
    out = {k: list(v) for k, v in stored.items()}
    for kind, rows in fresh.items():
        if len(rows) >= len(out.get(kind, [])):
            out[kind] = rows
    return out


def recheck_stage(db, season: int, stage_id: int) -> str | None:
    """Relee una etapa ya puntuada; si algo cambió, la guarda y recalcula los puntos. None si no se puede leer."""
    races = pending_races(db, season, stage_id)
    if not races:
        return None
    race, st = races[0], races[0]["stages"][0]
    links = race_links(race, cq_races(db, races, season).get(race["slug"]))
    fresh = stage_results(race, st, links, Riders(db, team_seasons(db, season))) if links else None
    if not fresh:
        return None
    stored: dict[str, list] = {}
    for kind, slug, pos in db.fetchall("select kind, rider_slug, position from public.result_full "
                                       "where stage_id = %s and kind <> 'kom_leader'", (stage_id,)):
        stored.setdefault(kind, []).append((slug, pos))
    merged = merge_results(stored, fresh)
    if {k: sorted(v) for k, v in merged.items()} == {k: sorted(v) for k, v in stored.items()}:
        return "sin cambios"
    store.set_results(db, stage_id, merged, race["is_stage_race"])
    store.set_ttt(db, stage_id, st.get("ttt", False))
    db.execute("select public.score_stage(%s)", (stage_id,))
    return "resultados corregidos: puntos recalculados"


def team_seasons(db, season: int) -> list[int]:
    """La temporada y, si sus equipos ya están en el juego, la siguiente."""
    return [season] + ([season + 1] if (db.scalar("select max(season) from public.team") or 0) > season else [])


def load_results(db, season: int, write: bool = False, stage_id: int | None = None) -> dict:
    """Carga lo pendiente de la temporada (o solo una etapa). Sin `write` solo cuenta lo que haría (no escribe nada)."""
    races = pending_races(db, season, stage_id)
    if not races:
        return dict(races=0, stages=0, ready=0, missing_races=[], missing_stages=[], written=write)
    by_slug = cq_races(db, races, season)
    teams: dict[str, str] = {}
    riders = Riders(db, team_seasons(db, season))

    plan = []                                              # (fecha, número, carrera, etapa, resultados)
    missing_races, missing_stages, startlists = [], [], 0
    for race in races:
        links = race_links(race, by_slug.get(race["slug"]))
        if not links:
            missing_races.append(race["name"])
            continue
        ready = 0
        for st in race["stages"]:
            res = stage_results(race, st, links, riders)
            if not res:
                missing_stages.append(f"{race['name']} {st['number']}")
                continue
            plan.append((st["date"], st["number"], race, st, res))
            ready += 1
        if not ready:
            continue
        if links["stages"] and not (race["has_full"] and race["lineup_done"]):
            teams = teams or {t["code"]: t["name"] for t in parse_team_list(get(f"cqRankingTeam.asp?year={season}", TEAMS_AGE_H))}
            race["startlist"] = race_startlist(links, riders, teams)
            startlists += 1

    summary = dict(races=len(races), stages=sum(len(r["stages"]) for r in races), ready=len(plan),
                   startlists=startlists, missing_races=missing_races, missing_stages=missing_stages,
                   riders_not_in_game=len(riders.unknown))
    if not write:
        return dict(summary, written=False)

    for race in races:
        if race.get("startlist"):
            if not race["has_full"]:
                store.set_startlist_full(db, race["id"], race["startlist"])
            if not race["has_startlist"]:
                store.set_startlist(db, race["id"], [r["slug"] for r in race["startlist"]])
            if not race["lineup_done"]:
                db.scalar("select public.auto_lineup(%s)", (race["id"],))
                db.execute("update public.ingest_task set status = 'done', last_error = null, updated_at = now() "
                           "where race_id = %s and kind in ('lineup', 'startlist') and status <> 'done'", (race["id"],))
    scored = 0
    for _, _, race, st, res in sorted(plan, key=lambda x: (x[0], x[2]["id"], x[1])):
        store.set_results(db, st["id"], res, race["is_stage_race"])
        store.set_ttt(db, st["id"], st.get("ttt", False))
        db.execute("select public.score_stage(%s)", (st["id"],))
        db.execute("update public.ingest_task set status = 'done', last_error = null, updated_at = now() "
                   "where stage_id = %s and kind = 'results' and status <> 'done'", (st["id"],))
        scored += 1
    return dict(summary, written=True, scored=scored)
