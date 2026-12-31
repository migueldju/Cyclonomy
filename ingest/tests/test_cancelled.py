"""Las carreras canceladas no se cargan aunque las fuentes las sigan listando."""
import unittest

from ingest import store


class FakeDb:
    def __init__(self):
        self.calls = []

    def scalar(self, sql, params=()):
        self.calls.append(sql)
        return "C1" if "classify_race" in sql else 7


def race(name):
    return dict(slug="x", name=name, uci_class="2.1", country="es", start_date="2027-01-14", end_date="2027-01-17", is_stage_race=True)


class CancelledRaces(unittest.TestCase):
    def test_skipped(self):
        for name in ("Vuelta Ciclista a Canarias", "Vuelta a México", "Tour de Mexico"):
            db = FakeDb()
            self.assertIsNone(store.upsert_race(db, race(name), 2027))
            self.assertEqual(db.calls, [])

    def test_others_and_other_seasons(self):
        self.assertEqual(store.upsert_race(FakeDb(), race("Vuelta a Murcia"), 2027), 7)
        self.assertEqual(store.upsert_race(FakeDb(), race("Vuelta a México"), 2028), 7)


if __name__ == "__main__":
    unittest.main()
