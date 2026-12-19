import json
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
from scripts.salvador import FILE, merge, parse, refresh

TEXT = """SALVADOR - BA   ATACADO   MAIS COMUM
sexta-feira, 18 dezembro, 2026
TOMATE EXTRA    CX. 20 / 22 KG    BA/PE    220,00    220,00    220,00    EST
OVOS BRANCOS EXTRA    CX. 30 DUZIAS    BA/ES/MG    170,00    170,00    170,00    EST"""


class Bulletin(unittest.TestCase):
    def test_revision(self):
        rows = parse(TEXT, "https://www.ba.gov.br/sde/", datetime(2026,12,19,tzinfo=timezone.utc))
        self.assertEqual(rows[0]["cents"], 22000)
        self.assertEqual(rows[1]["day"], "2026-12-18")
        self.assertEqual(merge(rows,[dict(r,collectedAt="later") for r in rows]), rows)
        self.assertEqual(len(merge(rows,[dict(rows[1], cents=18000)])),3)

    def test_outage(self):
        with tempfile.TemporaryDirectory() as folder:
            f = Path(folder)/"prices.json"
            f.write_bytes(FILE.read_bytes())
            with self.assertRaises(ValueError):
                refresh(f, lambda url: b"offline")
            self.assertEqual(json.loads(f.read_text()),json.loads(FILE.read_text()))
