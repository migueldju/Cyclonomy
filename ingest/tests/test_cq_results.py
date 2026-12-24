"""Tests de los resultados de CQranking, sin red ni base de datos.

    python -m unittest discover -s ingest/tests -t .
"""
import unittest
from unittest import mock

from ingest import cq_results as cq


class FakeRiders:
    def teams(self):
        return {5: "BBB", 6: "BBB"}

    def display(self, name):
        return name

    def slug(self, cq_id, name):
        return f"r{cq_id}"


def row(pos, rid):
    return f"<tr><td>{pos}</td><td><a href='rider.asp?riderid={rid}'>APELLIDO Nombre</a></td></tr>"


class StageResultsTests(unittest.TestCase):
    race = dict(is_stage_race=True)
    links = {"stages": {1: 11, 2: 12}, "finals": {"gc": 20, "kom": 21}}

    def run_stage(self, number, last, pages):
        with mock.patch.object(cq, "get", lambda path, *a: pages.get(path, "")):
            return cq.stage_results(self.race, dict(number=number, last=last), self.links, FakeRiders())

    def test_not_published(self):
        self.assertIsNone(self.run_stage(1, False, {}))

    def test_leader(self):
        res = self.run_stage(1, False, {"race.asp?raceid=11": row("leader", 9) + row("1.", 7) + row("2.", 9)})
        self.assertEqual(res, {"stage": [("r7", 1), ("r9", 2)], "gc": [("r9", 1)]})

    def test_last_stage_waits_for_final_gc(self):
        pages = {"race.asp?raceid=12": row("1.", 7)}
        self.assertIsNone(self.run_stage(2, True, pages))
        pages["race.asp?raceid=20"] = row("1.", 9) + row("2.", 7)
        self.assertEqual(self.run_stage(2, True, pages), {"stage": [("r7", 1)], "gc": [("r9", 1), ("r7", 2)]})


def team_row(pos, code):
    return f"<tr><td>{pos}</td><td><a href='team.asp?year=2026&teamcode={code}'>Equipo {code}</a></td></tr>"


def rider_row(rid, first=None, code=None):
    team = f"<td><a href=team.asp?year=2026&teamcode={code}>{code}</a></td>" if code else ""
    return f"<tr><td>{first or ''}</td><td><a href=rider.asp?riderid={rid}>APELLIDO Nombre</a></td>{team}</tr>"


class TeamTimeTrialTests(unittest.TestCase):
    page = ("<title>CQ Ranking - Vuelta, Stage 1 : A - B T.T.T.</title>" + rider_row(1, "leader", "AAA")
            + team_row("1.", "AAA") + rider_row(1) + team_row("2.", "FILIAL") + rider_row(5)
            + rider_row(2, "-", "AAA") + rider_row(6, "-", "BBB") + rider_row(3, "DNF", "AAA"))

    def test_riders_take_their_team_position(self):
        st = dict(number=1, last=False)
        with mock.patch.object(cq, "get", lambda path, *a: self.page):
            res = cq.stage_results(dict(is_stage_race=True), st, {"stages": {1: 11}, "finals": {}}, FakeRiders())
        self.assertTrue(st["ttt"])
        self.assertEqual(sorted(res["stage"]), [("r1", 1), ("r2", 1), ("r5", 2), ("r6", 2)])
        self.assertEqual(res["gc"], [("r1", 1)])

    def test_startlist_adds_every_page(self):
        pages = {"race.asp?raceid=11": self.page, "race.asp?raceid=20": "<title>GC</title>" + row("1.", 1) + row("2.", 8)}
        with mock.patch.object(cq, "get", lambda path, *a: pages.get(path, "")):
            sl = cq.race_startlist({"stages": {1: 11, 2: 12}, "finals": {"gc": 20}}, FakeRiders(), {"BBB": "Equipo B"})
        self.assertEqual({x["slug"]: x["team"] for x in sl},
                         {"r1": "AAA", "r2": "AAA", "r3": "AAA", "r5": "Equipo B", "r6": "Equipo B", "r8": ""})


class MergeTests(unittest.TestCase):
    def test_keeps_fuller_and_missing(self):
        stored = {"stage": [("a", 1), ("b", 2)], "gc": [("a", 1), ("b", 2)], "points": [("b", 1)]}
        fresh = {"stage": [("b", 1), ("a", 2)], "gc": [("a", 1)]}
        self.assertEqual(cq.merge_results(stored, fresh),
                         {"stage": [("b", 1), ("a", 2)], "gc": [("a", 1), ("b", 2)], "points": [("b", 1)]})


if __name__ == "__main__":
    unittest.main()
