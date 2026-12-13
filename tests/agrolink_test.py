"""No traffic or database writes. Numbers come from the CEASA-CE demo only."""
import json
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch

from scripts.agrolink import ROOT, collect, parse_history, region

URL = ROOT + "/cotacoes/historico/ce/banana-prata-kg"
SINCE = date(2022, 1, 1)
ARCHIVE = json.loads((Path(__file__).parents[1] / "data/archive.json").read_text())
VALUE = next(s["points"][-1][1] for s in ARCHIVE
             if s["product"] == "banana-prata" and s["region"] == "CE")
PRICE = f"{VALUE:.2f}".replace(".", ",")
ROW = f"<tr><td>03/2023</td><td>—</td><td>R$&nbsp;{PRICE}</td></tr>"
HTML = f"""<h1>Banana Prata (kg)</h1><table><thead><tr>
<th>Mês/Ano</th><th>Nacional</th><th>Estadual</th></tr></thead>
<tbody>{ROW}<tr><td>02/2023</td><td>{PRICE}</td><td>-</td></tr></tbody></table>"""


class AgrolinkTest(unittest.TestCase):
    def test_monthly_regions_without_imputation(self):
        rows = parse_history(HTML.encode("cp1252"), URL, SINCE)
        self.assertEqual([(r["region"], r["day"]) for r in rows],
                         [("BR", "2023-02"), ("CE", "2023-03")])
        self.assertEqual(rows[1]["price"], VALUE)
        self.assertIsNone(rows[0]["observedAt"])
        self.assertEqual(rows[1]["frequency"], "month")
        self.assertEqual(rows[1]["url"], URL)
        self.assertEqual(parse_history(HTML.encode(), URL, date(2023, 3, 1)), rows[1:])

    def test_reject_unknown_layout_package_variety_and_duplicates(self):
        for text in (HTML + HTML, HTML.replace(ROW, ROW + ROW), HTML.replace("kg", "cx 20kg"),
                     HTML.replace("Prata", "Nanica"), HTML.replace("Estadual", "Outra"),
                     HTML.replace(PRICE, "0"), HTML.replace("03/2023", "03/2999"),
                     HTML.replace(PRICE, "1.23"), "login", " ",
                     HTML.replace("03/2023", date.today().strftime("%m/%Y")).replace("02/2023", date.today().strftime("%m/%Y")),
                     f'<link rel="canonical" href="{URL.replace("/ce/", "/sp/")}">' + HTML):
            with self.subTest(text=text), self.assertRaises(ValueError):
                parse_history(text.encode(), URL, SINCE)

    def test_restrict_source(self):
        for link in (URL + "?x", URL + "/../", URL.replace("https", "http"),
                     URL.replace("/ce/", "/xx/"), URL.replace("www.", "other.")):
            with self.assertRaises(ValueError):
                region(link)

    @patch("scripts.agrolink.time.sleep")
    @patch("scripts.agrolink.fetch")
    def test_denied_never_reads_history(self, fetch, sleep):
        fetch.return_value = b"User-agent: *\nDisallow: /cotacoes/"
        with self.assertRaisesRegex(ValueError, "Disallowed"):
            collect(URL, None, SINCE)
        fetch.assert_called_once_with(ROOT + "/robots.txt")
        sleep.assert_not_called()

    @patch("scripts.agrolink.time.sleep")
    @patch("scripts.agrolink.fetch")
    def test_catalog_and_rate_limit(self, fetch, sleep):
        fetch.side_effect = [b"User-agent: *\nAllow: /\nCrawl-delay: 6",
                             f'<a href="{URL}">History</a>'.encode(), HTML.encode()]
        self.assertEqual(len(collect(None, "ce", SINCE)), 2)
        self.assertEqual([c.args[0] for c in fetch.call_args_list],
                         [ROOT + "/robots.txt", ROOT + "/cotacoes/", URL])
        self.assertEqual([c.args[0] for c in sleep.call_args_list], [6, 6])
