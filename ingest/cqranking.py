"""Equipos, ciclistas y calendario de la temporada desde CQranking (cqranking.com).

  /men/asp/gen/cqRankingTeam.asp?year={año}        equipos del año: código UCI, nombre y categoría (WTT, PRT…)
  /men/asp/gen/team.asp?year={año}&teamcode={X}    corredores del equipo: nombre, nacionalidad, fecha de nacimiento
  /men/asp/gen/RaceCal.asp?year={año}&month={m}    calendario del mes: fechas, clase UCI, país y nombre
  /men/asp/gen/tour.asp?tourid={id}                etapas de una vuelta: fecha, número, recorrido y km

El juego identifica carreras y ciclistas con el slug de PCS (los datos de temporadas anteriores vinieron de PCS), así que:
  · un ciclista que ya está en el juego se reconoce por su fecha de nacimiento y su apellido; uno nuevo recibe un slug
    sacado de su nombre
  · una carrera conserva el slug de la temporada anterior si se llama igual (o casi); una nueva, el de su nombre
"""
from __future__ import annotations

import datetime as dt
import hashlib
import html as htmllib
import logging
import os
import re
import time
import unicodedata

import requests

from .pcs_client import CACHE
from .sources import EXCLUDED_TEAMS

log = logging.getLogger("ingest.cqranking")

BASE = "https://cqranking.com/men/asp/gen/"
HEADERS = {"User-Agent": os.environ.get("CQ_USER_AGENT", "Cyclonomy/0.1 (https://github.com/migueldju/Cyclonomy)")}
MIN_DELAY = float(os.environ.get("CQ_MIN_DELAY", "3"))
LEVELS = {"WTT": "WT", "PROT": "PRT"}         # categorías de CQranking que entran en el juego → las nuestras
_last = 0.0
_pages: dict[str, str] = {}


def forget_pages() -> None:
    """Olvida lo leído en esta pasada (un proceso continuo tiene que ver los resultados nuevos)."""
    _pages.clear()


def get(path: str, max_age_h: float = 0) -> str:
    """HTML de una página (las de CQranking van en windows-1252). Una petición cada MIN_DELAY segundos.
    Con max_age_h vale la copia en disco de esas horas (las plantillas, que apenas cambian y son muchas páginas)."""
    global _last
    if path in _pages:
        return _pages[path]
    f = CACHE / ("cq-" + hashlib.md5(path.encode()).hexdigest() + ".html")
    if max_age_h > 0 and f.exists() and time.time() - f.stat().st_mtime < max_age_h * 3600:
        _pages[path] = f.read_text(encoding="utf-8")
        return _pages[path]
    for attempt in range(3):
        wait = MIN_DELAY - (time.time() - _last)
        if wait > 0:
            time.sleep(wait)
        try:
            r = requests.get(BASE + path, headers=HEADERS, timeout=60)
        except requests.ConnectionError:        # conexión cortada: se espera y se reintenta
            _last = time.time()
            if attempt == 2:
                raise
            time.sleep(30 * (attempt + 1))
            continue
        _last = time.time()
        if r.status_code in (429, 500, 502, 503):
            time.sleep(10 * (attempt + 1))
            continue
        r.raise_for_status()
        _pages[path] = r.content.decode("cp1252", errors="replace")
        if max_age_h > 0:
            CACHE.mkdir(parents=True, exist_ok=True)
            f.write_text(_pages[path], encoding="utf-8")
        return _pages[path]
    r.raise_for_status()
    return ""


# --------------------------------------------------------------------------- utilidades
def normalize(s: str) -> str:
    s = re.sub("[\u2019\x92]", "'", htmllib.unescape(s))          # «Tour de l’Ain» como «l'Ain»
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def slugify(s: str) -> str:
    return normalize(s).replace(" ", "-")


def _cells(row: str) -> list[str]:
    return [htmllib.unescape(re.sub(r"<[^>]+>", "", c)).replace("\xa0", " ").strip()
            for c in re.findall(r"<td[^>]*>(.*?)</td>", row, re.S)]


def _date(s: str, year: int | None = None) -> dt.date | None:
    m = re.fullmatch(r"(\d{1,2})/(\d{1,2})(?:/(\d{4}))?", s.strip())
    if not m:
        return None
    return dt.date(int(m.group(3) or year), int(m.group(2)), int(m.group(1)))


# Códigos de país de CQranking (los del COI, en mayúsculas o no) → ISO de dos letras, como el resto del juego
IOC = {
    "ALB": "al", "ALG": "dz", "AND": "ad", "ANG": "ao", "ARG": "ar", "ARM": "am", "AUS": "au", "AUT": "at", "AZE": "az",
    "BAH": "bs", "BAR": "bb", "BEL": "be", "BER": "bm", "BIH": "ba", "BLR": "by", "BOL": "bo", "BRA": "br", "BRN": "bh",
    "BUL": "bg", "CAN": "ca", "CHI": "cl", "CHN": "cn", "CMR": "cm", "COL": "co", "CRC": "cr", "CRO": "hr", "CUB": "cu",
    "CYP": "cy", "CZE": "cz", "DEN": "dk", "DOM": "do", "ECU": "ec", "EGY": "eg", "ERI": "er", "ESA": "sv", "ESP": "es",
    "EST": "ee", "ETH": "et", "FIN": "fi", "FRA": "fr", "GBR": "gb", "GEO": "ge", "GER": "de", "GRE": "gr", "GUA": "gt",
    "HKG": "hk", "HON": "hn", "HUN": "hu", "INA": "id", "IND": "in", "IRI": "ir", "IRL": "ie", "IRQ": "iq", "ISL": "is",
    "ISR": "il", "ITA": "it", "JAM": "jm", "JPN": "jp", "KAZ": "kz", "KEN": "ke", "KGZ": "kg", "KOR": "kr", "KOS": "xk",
    "KSA": "sa", "KUW": "kw", "LAT": "lv", "LIB": "lb", "LIE": "li", "LTU": "lt", "LUX": "lu", "MAR": "ma", "MAS": "my",
    "MDA": "md", "MEX": "mx", "MGL": "mn", "MKD": "mk", "MLT": "mt", "MNE": "me", "MON": "mc", "MRI": "mu", "NAM": "na",
    "NED": "nl", "NGR": "ng", "NOR": "no", "NZL": "nz", "OMA": "om", "PAN": "pa", "PAR": "py", "PER": "pe", "PHI": "ph",
    "POL": "pl", "POR": "pt", "PUR": "pr", "QAT": "qa", "ROU": "ro", "RSA": "za", "RUS": "ru", "RWA": "rw", "SGP": "sg",
    "SLO": "si", "SMR": "sm", "SRB": "rs", "SUI": "ch", "SVK": "sk", "SWE": "se", "SYR": "sy", "THA": "th", "TPE": "tw",
    "TUN": "tn", "TUR": "tr", "UAE": "ae", "UGA": "ug", "UKR": "ua", "URU": "uy", "USA": "us", "UZB": "uz", "VEN": "ve",
    "VIE": "vn", "ZIM": "zw", "LAO": "la", "CAM": "kh", "BEN": "bj", "BUR": "bf", "CIV": "ci", "GAB": "ga", "SEN": "sn",
}


def country(code: str | None) -> str | None:
    return IOC.get((code or "").upper())


# --------------------------------------------------------------------------- equipos y ciclistas
def parse_team_list(page: str) -> list[dict]:
    """Equipos del ranking por equipos del año: [{code, name, category, country}]."""
    out = []
    for row in re.findall(r"<tr[^>]*>(.*?)</tr>", page, re.S):
        code = re.search(r"teamcode=([A-Z0-9]+)", row)
        if not code:
            continue
        cells = [c for c in _cells(row) if c]
        # [puesto, nombre, categoría, puntos]
        cat = next((c for c in cells if re.fullmatch(r"[A-Z]{2,4}", c)), None)
        name = next((c for c in cells if not re.fullmatch(r"[\d.]+", c) and c != cat), None)
        if name:
            flag = re.search(r"flags?/([A-Za-z]{3})", row)
            out.append(dict(code=code.group(1), name=name, category=cat,
                            country=country(flag.group(1)) if flag else None))
    return out


def split_name(full: str) -> tuple[str, str]:
    """«VAN DER POEL Mathieu» → («Mathieu», «Van Der Poel»): el apellido va en mayúsculas delante del nombre."""
    words = full.split()
    surname = [w for w in words if w.upper() == w and re.search(r"[A-Za-zÀ-ÿ]", w)]
    given = [w for w in words if w not in surname]
    return " ".join(given), " ".join(w.capitalize() if "-" not in w else "-".join(p.capitalize() for p in w.split("-"))
                                      for w in surname)


def parse_team(page: str) -> list[dict]:
    """Corredores de la página de un equipo: [{cq_id, full_name, given, surname, nationality, birthdate, note}].
    La nota dice si solo está parte del año: «Contract from 1/02», «Contract until 31/01», «Trainee as from 1/08»."""
    out = []
    for row in re.findall(r"<tr[^>]*>(.*?)</tr>", page, re.S):
        rid = re.search(r"riderid=(\d+)", row, re.I)
        if not rid:
            continue
        flag = re.search(r"flags?/([A-Za-z]{3})", row)
        cells = [c for c in _cells(row) if c]
        birth = next((_date(c) for c in cells if re.fullmatch(r"\d{1,2}/\d{1,2}/\d{4}", c)), None)
        full = next((c for c in cells if re.search(r"[A-Za-z]", c) and not re.fullmatch(r"\d{1,2}/\d{1,2}/\d{4}", c)), "")
        note = next((c for c in cells if re.search(r"\b(from|until) \d{1,2}/\d{1,2}$", c)), None)
        given, surname = split_name(full)
        out.append(dict(cq_id=int(rid.group(1)), full_name=full, given=given, surname=surname,
                        nationality=country(flag.group(1)) if flag else None, birthdate=birth, note=note))
    return out


def in_team(rider: dict, year: int, today: dt.date) -> bool:
    """Si el corredor está ya (y todavía) en el equipo en cuya página de ese año sale, según su nota."""
    m = re.search(r"\b(from|until) (\d{1,2}/\d{1,2})$", rider.get("note") or "")
    if not m:
        return True
    day = _date(m.group(2), year)
    return today >= day if m.group(1) == "from" else today <= day


def parse_team_header(page: str) -> tuple[str | None, str | None]:
    """Nombre y categoría (WTT, PROT…) de la página de un equipo: el título es «CQ Ranking - NOMBRE - AÑO»."""
    title = re.search(r"<title>\s*CQ Ranking\s*-\s*(.*?)\s*-\s*\d{4}\s*</title>", page, re.S | re.I)
    text = re.sub(r"<[^>]+>", " ", page)
    cat = re.search(r"\b(WTT|PROT|CONT|CRS)\b", text)
    return (htmllib.unescape(title.group(1)).strip() if title else None), (cat.group(1) if cat else None)


def parse_team_country(page: str) -> str | None:
    """País del equipo: la bandera de la cabecera de su página, antes del primer corredor."""
    flag = re.search(r"flags?/([A-Za-z]{3})", re.split(r"riderid=\d", page, maxsplit=1, flags=re.I)[0].rpartition("<tr")[0])
    return country(flag.group(1)) if flag else None


def next_season_list(year: int, max_age_h: float = 0) -> list[dict]:
    """Equipos de una temporada que aún no ha empezado (su ranking está vacío): los del año anterior con su página
    del año nuevo. Si un equipo cambia de patrocinador cambia de código, y se encuentra el nuevo siguiendo a sus
    corredores (el equipo del año nuevo de la mayoría de los que se miran); si se reparten, el equipo desaparece."""
    out: dict[str, dict] = {}
    for t in parse_team_list(get(f"cqRankingTeam.asp?year={year - 1}", max_age_h)):
        if t["category"] not in LEVELS:
            continue
        code = t["code"]
        if not parse_team(get(f"team.asp?year={year}&teamcode={code}", max_age_h)):
            prev = re.findall(r"rider\.asp\?riderid=(\d+)", get(f"team.asp?year={year - 1}&teamcode={code}", max_age_h), re.I)
            votes: dict[str, int] = {}
            for rid in prev[:10]:
                hit = re.search(rf"year={year}&(?:amp;)?teamcode=([A-Z0-9]+)", get(f"rider.asp?riderid={rid}", max_age_h))
                if hit:
                    votes[hit.group(1)] = votes.get(hit.group(1), 0) + 1
            ranked = sorted(votes.items(), key=lambda kv: -kv[1]) + [(None, 0), (None, 0)]
            best, second = ranked[0], ranked[1]
            if best[1] < 3 or best[1] < 2 * second[1]:     # sin sucesor claro: el equipo desaparece
                log.info("%s no sigue en %s", t["name"], year)
                continue
            code = best[0]
        name, cat = parse_team_header(get(f"team.asp?year={year}&teamcode={code}", max_age_h))
        if code not in out:
            out[code] = dict(code=code, name=name or t["name"], category=cat)
    return list(out.values())


def fetch_teams(year: int, max_age_h: float = 0) -> list[dict]:
    """WorldTeams y ProTeams del año con sus corredores: [{code, name, level, riders: [...]}]."""
    teams = []
    listed = parse_team_list(get(f"cqRankingTeam.asp?year={year}", max_age_h)) or next_season_list(year, max_age_h)
    for t in listed:
        level = LEVELS.get(t["category"] or "")
        if not level:
            continue
        if slugify(t["name"]) in EXCLUDED_TEAMS:       # equipos fuera del juego
            log.info("Equipo excluido: %s", t["name"])
            continue
        page = get(f"team.asp?year={year}&teamcode={t['code']}", max_age_h)
        riders = parse_team(page)
        teams.append(dict(code=t["code"], name=t["name"], level=level, riders=riders,
                          country=t.get("country") or parse_team_country(page)))
        log.info("%s (%s): %s corredores", t["name"], level, len(riders))
    return teams


def match_riders(db, riders: list[dict]) -> list[dict]:
    """Añade a cada corredor el slug del juego: el del ciclista con su misma fecha de nacimiento y algún apellido en
    común; si no hay ninguno (ciclista nuevo), uno sacado de su nombre («mathieu-van-der-poel»). `known` dice cuál."""
    # ciclistas del juego sin fecha de nacimiento: por el nombre, y la fecha de CQranking los completa
    no_birth = {frozenset(normalize(name).split()): (slug, name) for slug, name in
                db.fetchall("select pcs_slug, name from public.rider where birthdate is null")}
    by_birth: dict[dt.date, list[tuple[str, str]]] = {}
    for slug, name, birth in db.fetchall("select pcs_slug, name, birthdate from public.rider where birthdate is not null"):
        by_birth.setdefault(birth, []).append((slug, name))
    out = []
    for r in riders:
        words = set(normalize(r["surname"]).split())
        hits = [(s, n) for s, n in by_birth.get(r["birthdate"], [])
                if words & (set(normalize(n).split()) | set(s.split("-")))]
        if len(hits) > 1:                         # gemelos (misma fecha y apellido): desempata el nombre de pila
            given = normalize(r["given"]).split()[:1]
            hits = [(s, n) for s, n in hits if set(given) & (set(normalize(n).split()) | set(s.split("-")))]
        if not hits:
            hits = [h for h in [no_birth.get(frozenset(normalize(f"{r['given']} {r['surname']}").split()))] if h]
        if len(hits) == 1:
            out.append(dict(r, slug=hits[0][0], name=hits[0][1], known=True))
        else:
            first = r["given"].split()[0] if r["given"] else ""
            name = f"{first} {r['surname']}".strip()
            out.append(dict(r, slug=slugify(name), name=name, known=False))
    return out


# --------------------------------------------------------------------------- calendario
def _uci_class(cq: str) -> str | None:
    """Clase de CQranking → la nuestra (la de PCS). Los nacionales no entran."""
    c = cq.strip().upper()
    if re.match(r"(WC|CC)U", c):                  # sub-23
        return None
    if re.fullmatch(r"GT\d*", c):                 # Tour (GT1), Giro y Vuelta (GT2)
        return "2.UWT"
    if c.startswith("WC"):
        return "WC"
    if c.startswith("CC"):
        return "CC"
    m = re.fullmatch(r"([12])\.(WT\d*|UWT|PS|PRO|1)", c)
    if not m:
        return None
    # WorldTour (CQranking: WT1…WT3) y ProSeries (PS) con los nombres de PCS
    return f"{m.group(1)}." + {"PS": "PRO", "PRO": "PRO", "1": "1"}.get(m.group(2), "UWT")


def parse_calendar(page: str, year: int) -> list[dict]:
    """Carreras del mes: [{cq_id, tour_id, name, uci_class, country, start_date, end_date}]."""
    out = []
    for row in re.findall(r"<tr[^>]*>(.*?)</tr>", page, re.S):
        race = re.search(r"race\.asp\?raceid=(\d+)[^>]*>([^<]+)<", row, re.I)
        if not race:
            continue
        cells = [c for c in _cells(row) if c]
        dates = [_date(c) for c in cells if re.fullmatch(r"\d{1,2}/\d{1,2}/\d{4}", c)]
        # la clase va tras las fechas: «2.UWT», «1.Pro», «NC3», «NCT5», «WC…», «CC…» (el número de fila no cuenta)
        cls = next((c for c in cells if re.fullmatch(r"[12]\.[A-Za-z0-9]+|GT\d*|NCT?\d+|WC\w*|CC\w*", c)), "")
        flag = re.search(r'flags?/([A-Za-z]{3})', row)
        tour = re.search(r"tour\.asp\?tourid=(\d+)", row, re.I)
        out.append(dict(cq_id=int(race.group(1)), tour_id=int(tour.group(1)) if tour else None,
                        name=htmllib.unescape(race.group(2)).strip(), cq_class=cls, uci_class=_uci_class(cls),
                        country=country(flag.group(1)) if flag else None,
                        start_date=dates[0] if dates else None, end_date=dates[-1] if dates else None))
    return out


def parse_tour(page: str, year: int) -> list[dict]:
    """Etapas de una vuelta: [{number, date, distance_km, is_itt, name}] (el prólogo es la 0)."""
    out = []
    for row in re.findall(r"<tr[^>]*>(.*?)</tr>", page, re.S):
        cells = [c for c in _cells(row) if c]
        if len(cells) < 2:
            continue
        date = _date(cells[0], year)
        m = re.match(r"(Prologue|Stage\s+(\d+))\s*[a-z]?\s*:?\s*(.*)", cells[1], re.I)
        if not date or not m:
            continue
        number = 0 if m.group(1).lower().startswith("prologue") else int(m.group(2))
        km = re.search(r"\(([\d.,]+)\s*km\)", m.group(3))
        text = cells[1]
        out.append(dict(number=number, date=date, name=text,
                        distance_km=float(km.group(1).replace(",", ".")) if km else None,
                        is_itt=bool(re.search(r"i\.?t\.?t\.?|time trial|prologue|chrono", text, re.I))))
    return out


def fetch_calendar(year: int, months: range = range(1, 13)) -> list[dict]:
    """Carreras del año que entran en el juego (WT, .Pro, .1 y campeonatos mundiales y continentales), con etapas."""
    races = []
    for month in months:
        for r in parse_calendar(get(f"RaceCal.asp?year={year}&month={month}"), year):
            if not r["uci_class"] or not r["start_date"]:
                continue
            stage_race = r["uci_class"].startswith("2.")
            r["is_stage_race"] = stage_race
            if stage_race and r["tour_id"]:
                r["stages"] = parse_tour(get(f"tour.asp?tourid={r['tour_id']}"), year)
            if not r.get("stages"):
                r["stages"] = [dict(number=1, date=r["start_date"], distance_km=None,
                                    is_itt=bool(re.search(r"i\.?t\.?t\.?|time trial", r["name"], re.I)))]
            races.append(r)
    return races


# palabras que no distinguen una carrera de otra
_GENERIC = {"tour", "the", "de", "du", "des", "la", "le", "les", "el", "of", "and", "a", "al", "di", "del", "della", "van",
            "grand", "prix", "gp", "grote", "prijs", "classic", "classica", "clasica", "classique", "race", "trofeo",
            "vuelta", "volta", "giro", "ronde", "circuit", "cup", "coppa", "me", "road", "i", "t", "r", "rr", "itt"}


def _distinct(name: str) -> set[str]:
    return set(normalize(name).split()) - _GENERIC


def match_races(db, races: list[dict], season: int, extra: list[tuple] = ()) -> list[dict]:
    """Añade a cada carrera el slug de PCS. Primero, la carrera de esta temporada ya cargada que empieza el mismo día
    (±1) y comparte alguna palabra distintiva del nombre; si no, la de la temporada anterior cuyo nombre más se le
    parece en palabras distintivas («Vuelta a Murcia» no es la Vuelta a España); si no, un slug sacado de su nombre.
    `extra`: más carreras de esta temporada ya conocidas (slug, nombre, primer día)."""
    same = db.fetchall("select pcs_slug, name, start_date from public.race where season = %s", (season,)) + list(extra)
    previous = db.fetchall("select pcs_slug, name from public.race where season = %s", (season - 1,))
    out = []
    for r in races:
        mine = _distinct(r["name"])
        best = None
        near = [(s, n) for s, n, d in same if abs((d - r["start_date"]).days) <= 1]
        scored = [(len(mine & (_distinct(n) | set(s.split("-")))), s) for s, n in near]
        scored = [x for x in scored if x[0] > 0]
        if scored:
            best = max(scored)[1]
        elif mine:
            for slug, name in previous:
                theirs = _distinct(name) | (set(slug.split("-")) - _GENERIC)
                if len(mine & theirs) / len(mine) >= 0.6 and len(mine & theirs) / max(len(theirs), 1) >= 0.5:
                    best = slug
                    break
        out.append(dict(r, slug=best or slugify(r["name"]), known=bool(best)))
    return out


# --------------------------------------------------------------------------- carga
def load_teams(db, season: int, write: bool = False) -> dict:
    """Equipos y corredores de la temporada. Sin `write` solo cuenta lo que haría (no escribe nada)."""
    from . import store
    teams = fetch_teams(season)
    if not teams:
        raise RuntimeError(f"CQranking aún no tiene los equipos de {season}")
    riders = []
    for t in teams:
        t["slug"] = f"{slugify(t['name'])}-{season}"
        # solo los que están hoy en el equipo: ni los que llegan más adelante ni los que ya se han ido
        t["riders"] = [r for r in t["riders"] if in_team(r, season, dt.date.today())]
        for r in match_riders(db, t["riders"]):
            riders.append(dict(r, team_slug=t["slug"]))
    summary = dict(teams=len(teams), riders=len(riders), known=sum(r["known"] for r in riders),
                   new=sum(not r["known"] for r in riders),
                   no_birthdate=sum(1 for r in riders if not r["birthdate"]))
    if not write:
        return dict(summary, written=False)
    # la carga da de baja a quien no aparece: con una lectura a medias no se toca nada
    active = db.scalar("select count(*) from public.rider where active") or 0
    if len(riders) < 0.8 * active:
        raise RuntimeError(f"CQranking solo trae {len(riders)} corredores y hay {active} en el juego: no se carga")
    team_ids = {t["slug"]: store.upsert_team(db, t["slug"], t["name"], t["level"], season) for t in teams}
    store.set_team_countries(db, teams)
    for r in riders:
        store.upsert_rider(db, r["slug"], r["name"], team_ids[r["team_slug"]], r["nationality"], r["birthdate"])
    summary["inactive"] = store.deactivate_missing(db, [r["slug"] for r in riders])
    summary["removed_teams"] = store.delete_stale_teams(db, season, list(team_ids))
    summary["new_valued"] = store.value_new_riders(db)
    db.execute("select public.relink_results()")
    return dict(summary, written=True)


def load_calendar(db, season: int, write: bool = False) -> dict:
    """Carreras y etapas de la temporada. Sin `write` solo cuenta lo que haría (no escribe nada)."""
    from . import store
    races = match_races(db, fetch_calendar(season), season)
    summary = dict(races=len(races), known=sum(r["known"] for r in races), new=sum(not r["known"] for r in races),
                   stages=sum(len(r["stages"]) for r in races))
    if not write:
        return dict(summary, written=False)
    n_races = skipped = 0
    for r in races:
        race_id = store.upsert_race(db, r, season)
        if race_id is None:                # ninguna regla de categoría la acepta (excluida)
            skipped += 1
            continue
        n_races += 1
        for s in r["stages"]:
            store.upsert_stage(db, race_id, s)
    return dict(summary, written=True, loaded=n_races, skipped=skipped)
