"""Resultados de las etapas pendientes desde CQranking.

Por cada carrera con etapas ya corridas y sin puntuar:
  · la lista de salida, si falta, sale de la primera etapa (todos los que tomaron la salida, también los que abandonan),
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


def parse_result(page: str) -> list[dict]:
    """Filas de un resultado: [{pos (None si no terminó), status (leader, DNF, DNS…), cq_id, name, team}]."""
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
        self.by_cq: dict[int, str] = {}
        for year in years:
            for t in parse_team_list(get(f"cqRankingTeam.asp?year={year}")):
                if t["category"] not in LEVELS:
                    continue
                for r in match_riders(db, parse_team(get(f"team.asp?year={year}&teamcode={t['code']}"))):
                    if r["known"]:
                        self.by_cq.setdefault(r["cq_id"], r["slug"])
        self.by_words: dict[frozenset, list[str]] = {}
        for slug, name in db.fetchall("select pcs_slug, name from public.rider"):
            self.by_words.setdefault(frozenset(normalize(name).split()), []).append(slug)
        self.unknown: set[str] = set()

    def display(self, cq_name: str) -> str:
        given, surname = split_name(cq_name)
        return f"{given} {surname}".strip()

    def slug(self, cq_id: int, cq_name: str) -> str:
        if cq_id in self.by_cq:
            return self.by_cq[cq_id]
        name = self.display(cq_name)
        hits = self.by_words.get(frozenset(normalize(name).split()), [])
        if len(hits) == 1:
            return hits[0]
        self.unknown.add(name)
        return slugify(name)


def pending_races(db, season: int) -> list[dict]:
    """Carreras de la temporada con etapas ya corridas (las de hoy, pasada la llegada prevista) y sin puntuar."""
    rows = db.fetchall(
        "select r.id, r.pcs_slug, r.name, r.start_date, r.end_date, r.is_stage_race, r.auto_lineup_done, "
        "       (select count(*) from public.startlist_rider x where x.race_id = r.id), "
        "       (select count(*) from public.startlist x where x.race_id = r.id), "
        "       s.id, s.number, s.date, s.number = (select max(z.number) from public.stage z where z.race_id = r.id) "
        "from public.stage s join public.race r on r.id = s.race_id "
        "where r.season = %s and s.status <> 'scored' "
        "  and (s.date < (public.app_now() at time zone 'Europe/Madrid')::date or s.est_finish_at < public.app_now()) "
        "order by s.date, r.id, s.number", (season,))
    races: dict[int, dict] = {}
    for rid, slug, name, sd, ed, sr, done, n_full, n_sl, sid, num, date, last in rows:
        r = races.setdefault(rid, dict(id=rid, slug=slug, name=name, start_date=sd, end_date=ed, is_stage_race=sr,
                                       lineup_done=done, has_full=n_full > 0, has_startlist=n_sl > 0, stages=[]))
        r["stages"].append(dict(id=sid, number=num, date=date, last=last))
    return list(races.values())


def load_results(db, season: int, write: bool = False) -> dict:
    """Carga lo pendiente de la temporada. Sin `write` solo cuenta lo que haría (no escribe nada)."""
    races = pending_races(db, season)
    if not races:
        return dict(races=0, stages=0, written=write)
    months = sorted({(d.year, d.month) for r in races for d in (r["start_date"], r["end_date"])})
    cal = [c for y, m in months for c in parse_calendar(get(f"RaceCal.asp?year={y}&month={m}"), y)
           if c["start_date"] and c["uci_class"]]
    for c in cal:
        c["stages"] = []                                   # match_races solo mira nombre y fechas
    by_slug: dict[str, dict] = {}
    for c in match_races(db, cal, season):
        if c["known"]:
            by_slug.setdefault(c["slug"], c)
    teams = {t["code"]: t["name"] for t in parse_team_list(get(f"cqRankingTeam.asp?year={season}"))}
    riders = Riders(db, [season, season + 1])

    plan = []                                              # (fecha, número, carrera, etapa, resultados)
    missing_races, missing_stages, startlists = [], [], 0
    for race in races:
        c = by_slug.get(race["slug"])
        if not c:
            missing_races.append(race["name"])
            continue
        if race["is_stage_race"]:
            if not c["tour_id"]:
                missing_races.append(race["name"])
                continue
            links = parse_tour_races(get(f"tour.asp?tourid={c['tour_id']}"))
        else:
            links = {"stages": {1: c["cq_id"]}, "finals": {}}
        for st in race["stages"]:
            raceid = links["stages"].get(st["number"])
            rows = parse_result(get(f"race.asp?raceid={raceid}")) if raceid else []
            ranked = [x for x in rows if x["pos"]]
            if not ranked:
                missing_stages.append(f"{race['name']} {st['number']}")
                continue
            res = {"stage": [(riders.slug(x["cq_id"], x["name"]), x["pos"]) for x in ranked]}
            if race["is_stage_race"]:
                if st["last"]:
                    for kind, fid in links["finals"].items():
                        fin = [x for x in parse_result(get(f"race.asp?raceid={fid}")) if x["pos"]]
                        if fin:
                            res[kind] = [(riders.slug(x["cq_id"], x["name"]), x["pos"]) for x in fin]
                if "gc" not in res:
                    # líder tras la etapa; en la primera, si no viene, el ganador
                    leader = next((x for x in rows if x["status"] == "leader"), None)
                    if leader or st["number"] == min(links["stages"]):
                        res["gc"] = [(riders.slug((leader or ranked[0])["cq_id"], (leader or ranked[0])["name"]), 1)]
            plan.append((st["date"], st["number"], race, st, res))
        # lista de salida: la de la primera etapa con resultado (todos los que salieron)
        first = min(links["stages"].items(), default=None)
        if first and not (race["has_full"] and race["lineup_done"]):
            first_page = parse_result(get(f"race.asp?raceid={first[1]}"))
            race["startlist"] = [dict(slug=riders.slug(x["cq_id"], x["name"]), name=riders.display(x["name"]), nationality=None,
                                      bib=None, team=teams.get(x["team"] or "", x["team"] or ""))
                                 for x in first_page if x["status"] != "leader"]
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
        db.execute("select public.score_stage(%s)", (st["id"],))
        db.execute("update public.ingest_task set status = 'done', last_error = null, updated_at = now() "
                   "where stage_id = %s and kind = 'results' and status <> 'done'", (st["id"],))
        scored += 1
    return dict(summary, written=True, scored=scored)
