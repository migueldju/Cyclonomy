import datetime as dt
import unittest

from ingest.history import parse_label, parse_season


def row(date, pos, label):
    return (f"<tr><td>&nbsp;</td><td>{date}</td><td>GT1s</td><td><img src='/common/flags/Fra.gif'>&nbsp;</td><td>{pos}</td>"
            f"<td><a href=race.asp?raceid=1>{label}</a></td><td>25</td></tr>")


class HistoryTest(unittest.TestCase):
    def test_labels(self):
        self.assertEqual(parse_label("Tour de France, Stage 14 : Mulhouse - Le Markstein"), ("Tour de France", "stage", 14))
        self.assertEqual(parse_label("Tour de Romandie, Prologue : Villars I.T.T."), ("Tour de Romandie", "stage", 0))
        self.assertEqual(parse_label("Giro d'Italia, Points classification"), ("Giro d'Italia", "points", 1))
        self.assertEqual(parse_label("Giro d'Italia, Mountains classification"), ("Giro d'Italia", "kom", 1))
        self.assertEqual(parse_label("Paris - Nice"), ("Paris - Nice", None, 1))
        self.assertIsNone(parse_label("Giro d'Italia, Youth classification"))
        self.assertIsNone(parse_label("Settimana Coppi e Bartali, Stage 1b : Gatteo - Gatteo"))

    def test_season(self):
        page = (row("19/07/2026", "DNF", "Tour de France, Stage 15 : A - B") + row("5/07/2026", "leader", "Tour de France, Stage 2 : A - B")
                + row("5/07/2026", "4", "Tour de France, Stage 2 : A - B"))
        self.assertEqual(parse_season(page), [dict(date=dt.date(2026, 7, 5), position=4, race="Tour de France", kind="stage", number=2)])


if __name__ == "__main__":
    unittest.main()
