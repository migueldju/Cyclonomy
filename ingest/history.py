"""Historial de resultados de una temporada pasada (p. ej. 2026), solo para la ficha del ciclista, desde CQranking.

    /men/asp/gen/rider_palm.asp?riderid={id}&year={año}&all=1    todos los puestos del corredor en la temporada

El calendario de CQranking de esa temporada da la clase UCI y las fechas de cada carrera. Solo guarda carreras que
encajan en una categoría del juego, y solo AÑADE: lo que ya hay en el historial ni se borra ni se cambia.
"""
from __future__ import annotations

import datetime as dt
import html as htmllib
import logging
import re

from .cqranking import _cells, _date, fetch_teams, get, match_races, match_riders, normalize, parse_calendar

log = logging.getLogger("ingest.history")

_FINALS = {"points classification": "points", "mountains classification": "kom"}


def parse_label(label: str) -> tuple[str, str | None, int] | None:
    """«Tour de France, Stage 15 : …» → ('Tour de France', 'stage', 15); «…, Points classification» → (…, 'points', 1);
    solo el nombre → (nombre, None, 1): la general o la clásica. None si no interesa (jóvenes, etapas partidas…)."""
    m = re.match(r"(.+?), (?:(Prologue)\b|Stage (\d+)([a-z])?\b)", label)
    if m:
        return None if m.group(4) else (m.group(1), "stage", 0 if m.group(2) else int(m.group(3)))
    m = re.match(r"(.+), ([^,]*classification)\s*$", label, re.I)
    if m:
        kind = _FINALS.get(m.group(2).lower())
        return (m.group(1), kind, 1) if kind else None
    return label, None, 1


def parse_season(page: str) -> list[dict]:
    """Puestos de un corredor en la temporada: [{date, position, race, kind, number}] (sin abandonos ni lideratos)."""
    out = []
    for row in re.findall(r"<tr[^>]*>(.*?)</tr>", page, re.S):
        link = re.search(r"race\.asp\?raceid=\d+[^>]*>([^<]+)<", row, re.I)
        if not link:
            continue
        cells = [c for c in _cells(row) if c]
        text = htmllib.unescape(link.group(1)).replace("\xa0", " ").strip()
        date = next((_date(c) for c in cells if re.fullmatch(r"\d{1,2}/\d{1,2}/\d{4}", c)), None)
        before = cells[cells.index(text) - 1] if text in cells else ""
        parsed = parse_label(text)
        if date and parsed and before.isdigit() and int(before) >= 1:
            out.append(dict(date=date, position=int(before), race=parsed[0], kind=parsed[1], number=parsed[2]))
    return out


class Races:
    """Las carreras de la temporada en CQranking, con el slug y la categoría del juego, por nombre y fecha."""

    def __init__(self, db, season: int):
        cal = [dict(c, stages=[]) for m in range(1, 13)
               for c in parse_calendar(get(f"RaceCal.asp?year={season}&month={m}", 24 * 7), season)
               if c["uci_class"] and c["start_date"]]
        # las carreras que ya están en el historial conservan su slug, para no repetirlas con otro nombre
        stored = db.fetchall("select race_slug, race_name, min(date) from public.rider_history_result where season = %s "
                             "group by 1, 2", (season,))
        self.by_name: dict[str, list[dict]] = {}
        for r in match_races(db, cal, season, stored):
            r["category"] = db.scalar("select public.classify_race(%s, %s, %s)", (r["slug"], r["name"], r["uci_class"]))
            r["is_stage_race"] = r["uci_class"].startswith("2.")
            self.by_name.setdefault(normalize(r["name"]), []).append(r)

    def find(self, name: str, date: dt.date) -> dict | None:
        day = dt.timedelta(days=1)
        return next((r for r in self.by_name.get(normalize(name), [])
                     if r["start_date"] - day <= date <= r["end_date"] + day), None)


def load_history(db, season: int, write: bool = False, everyone: bool = False) -> dict:
    """Completa el historial de la temporada: por defecto, el de los ciclistas activos que no tienen ninguno; con
    `everyone`, repasa a todos. Sin `write` solo cuenta lo que haría (no escribe nada)."""
    current = db.scalar("select max(season) from public.team") or season
    ids = {}
    for team in fetch_teams(current, 24 * 7):
        for r in match_riders(db, team["riders"]):
            if r["known"]:
                ids[r["slug"]] = r["cq_id"]
    riders = db.fetchall(
        "select r.id, r.pcs_slug from public.rider r where r.active and (%s or not exists "
        "  (select 1 from public.rider_history_result h where h.rider_id = r.id and h.season = %s)) order by r.id",
        (everyone, season))
    have = set(db.fetchall("select rider_id, race_slug, kind, number from public.rider_history_result where season = %s",
                           (season,)))
    races = Races(db, season)
    rows, not_in_cq, empty, unknown = [], 0, 0, set()
    for rider_id, slug in riders:
        if slug not in ids:
            not_in_cq += 1
            continue
        results = parse_season(get(f"rider_palm.asp?riderid={ids[slug]}&year={season}&all=1&current=0", 24))
        empty += not results
        for x in results:
            race = races.find(x["race"], x["date"])
            if not race:
                unknown.add(x["race"])                     # nacionales, .2, sub-23…: fuera del juego
                continue
            if not race["category"] or (x["kind"] and not race["is_stage_race"]):
                continue
            kind = x["kind"] or ("gc" if race["is_stage_race"] else "stage")
            key = (rider_id, race["slug"], kind, x["number"])
            if key in have:
                continue
            have.add(key)
            rows.append((rider_id, season, race["slug"], race["name"], race["uci_class"], race["category"],
                         race["is_stage_race"], x["number"], x["date"], kind, x["position"], race.get("country")))
    summary = dict(riders=len(riders), not_in_cq=not_in_cq, without_results=empty, results=len(rows),
                   races=len({r[2] for r in rows}), races_out_of_game=len(unknown), written=write)
    if write and rows:
        with db.conn.transaction(), db.conn.cursor() as cur:
            cur.executemany(
                "insert into public.rider_history_result (rider_id, season, race_slug, race_name, uci_class, category, "
                "  is_stage_race, number, date, kind, position, country) "
                "values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) on conflict do nothing", rows)
    log.info("Historial %s: %s", season, summary)
    return summary
