"""Tests de los resultados de CQranking, sin red ni base de datos.

    python -m unittest discover -s ingest/tests -t .
"""
import unittest
from unittest import mock

from ingest import cq_results as cq


class FakeRiders:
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


class MergeTests(unittest.TestCase):
    def test_keeps_fuller_and_missing(self):
        stored = {"stage": [("a", 1), ("b", 2)], "gc": [("a", 1), ("b", 2)], "points": [("b", 1)]}
        fresh = {"stage": [("b", 1), ("a", 2)], "gc": [("a", 1)]}
        self.assertEqual(cq.merge_results(stored, fresh),
                         {"stage": [("b", 1), ("a", 2)], "gc": [("a", 1), ("b", 2)], "points": [("b", 1)]})


if __name__ == "__main__":
    unittest.main()
