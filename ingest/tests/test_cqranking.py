"""Tests del cargador de CQranking con HTML SIMULADO (imita su estructura; no es HTML real descargado).

    python -m unittest discover -s ingest/tests -t .
"""
import datetime as dt
import unittest
from pathlib import Path

from ingest import cqranking as cq

FX = Path(__file__).parent / "fixtures"


def fx(name):
    return (FX / name).read_text(encoding="utf-8")


class TeamTests(unittest.TestCase):
    def test_team_list(self):
        teams = cq.parse_team_list(fx("cq_team_list.html"))
        self.assertEqual([(t["code"], t["category"]) for t in teams], [("UEX", "WTT"), ("TBV", "PROT"), ("XYZ", "CONT")])
        self.assertEqual([cq.LEVELS.get(t["category"]) for t in teams], ["WT", "PRT", None])

    def test_team_country(self):
        row = '<tr><td>1.</td><td><img src="/common/flags/Ned.gif"></td><td><a href=team.asp?year=2026&teamcode=TVL>Team Visma</a></td><td>WTT</td></tr>'
        self.assertEqual(cq.parse_team_list(row)[0]["country"], "nl")
        rider = '<tr><td><img src="/common/flags/POR.gif"></td><td><a href=rider.asp?riderid=1>X</a></td></tr>'
        self.assertEqual(cq.parse_team_country('<img src="/common/flags/Uae.gif">' + rider), "ae")
        self.assertIsNone(cq.parse_team_country("<table>" + rider))      # sin bandera propia no vale la del corredor

    def test_team_riders(self):
        riders = cq.parse_team(fx("cq_team.html"))
        self.assertEqual(riders[0]["given"], "Joao Pedro Gonçalves")
        self.assertEqual(riders[0]["surname"], "Almeida")
        self.assertEqual(riders[0]["nationality"], "pt")
        self.assertEqual(riders[0]["birthdate"], dt.date(1998, 8, 5))
        self.assertEqual((riders[1]["given"], riders[1]["surname"], riders[1]["nationality"]), ("Mathieu", "Van Der Poel", "nl"))

    def test_part_of_the_year(self):
        row = ('<tr><td><a href=rider.asp?riderid=1>MARTINEZ Aitor</a></td><td>19/12/2008</td><td>-</td>'
               '<td>Contract from 1/02</td></tr><tr><td><a href=rider.asp?riderid=2>JENSEN Chris</a></td>'
               '<td>06/07/1989</td><td>Contract until 31/01</td></tr>'
               '<tr><td><a href=rider.asp?riderid=3>PLAPP Lucas</a></td><td>25/12/2000</td><td>70</td></tr>')
        riders = cq.parse_team(row)
        self.assertEqual([r["note"] for r in riders], ["Contract from 1/02", "Contract until 31/01", None])

        def ids(day):
            return [r["cq_id"] for r in riders if cq.in_team(r, 2027, day)]
        self.assertEqual(ids(dt.date(2026, 12, 28)), [2, 3])
        self.assertEqual(ids(dt.date(2027, 1, 31)), [2, 3])
        self.assertEqual(ids(dt.date(2027, 2, 1)), [1, 3])


class CalendarTests(unittest.TestCase):
    def test_calendar_classes(self):
        races = cq.parse_calendar(fx("cq_calendar.html"), 2027)
        self.assertEqual([(r["name"], r["uci_class"]) for r in races], [
            ("Tour Down Under", "2.UWT"), ("Surf Coast Classic", "1.PRO"),
            ("National Championships Australia R.R.", None), ("Trofeo Palma", "1.1")])
        tdu = races[0]
        self.assertEqual((tdu["start_date"], tdu["end_date"], tdu["tour_id"], tdu["country"]),
                         (dt.date(2027, 1, 20), dt.date(2027, 1, 25), 7, "au"))
        self.assertEqual(races[1]["start_date"], races[1]["end_date"])

    def test_grand_tours(self):
        page = ("<tr><td>1</td><td>2/07/2027</td><td>25/07/2027</td><td>GT1</td>"
                "<td><a href=race.asp?raceid=5>Tour de France</a></td><td><a href=tour.asp?tourid=9>Stages</a></td></tr>")
        race = cq.parse_calendar(page, 2027)[0]
        self.assertEqual((race["uci_class"], race["tour_id"], race["end_date"]), ("2.UWT", 9, dt.date(2027, 7, 25)))

    def test_under_23_out(self):
        self.assertEqual([cq._uci_class(c) for c in ("WCRR", "WCTT", "WCU", "WCUT", "CC1")], ["WC", "WC", None, None, "CC"])

    def test_curly_apostrophe(self):
        self.assertEqual(cq.slugify("Tour de l\u2019Ain"), "tour-de-l-ain")

    def test_tour_stages(self):
        stages = cq.parse_tour(fx("cq_tour.html"), 2027)
        self.assertEqual([(s["number"], s["is_itt"]) for s in stages], [(0, True), (1, False), (2, True)])
        self.assertEqual(stages[1]["distance_km"], 150.0)
        self.assertEqual(stages[2]["date"], dt.date(2027, 1, 22))


if __name__ == "__main__":
    unittest.main()
