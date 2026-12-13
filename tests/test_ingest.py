import io
import unittest
from datetime import date

from scripts.ingest import extract, summary

URL = "https://raw.githubusercontent.com/thalisreboucas/Previsao_ceasa_ce/af98257704aa98d3b06cba6d8832b8b6b025adf2/Dados_Ceasa_Preco.xlsx"
# Parser fixtures use historical tomato values. Time and grade are test fields only.
PROHORT = "dsc_produto;dsc_ceasa;sig_unidade_medida;data_preco;preco_diario\n"
ROW = "TOMATE;CEASA-CE;KG;2023/03/29;4,00\n"


def parse(text, source="Conab"):
    return extract(io.StringIO(text), source, URL, "CE", "CEASA-CE", "tomate",
                   "kg", date(2023, 3, 28))


class ImportTest(unittest.TestCase):
    def test_prohort(self):
        rows = parse(PROHORT + ROW.replace("KG", "UN") + ROW + ROW.replace("29", "28").replace("4,00", "3,90"))
        self.assertEqual([row["price"] for row in rows], [3.9, 4])
        self.assertIsNone(rows[1]["observedAt"])
        self.assertEqual(summary(rows)["unknown/unknown"]["mean"], 3.95)

    def test_ceasa(self):
        rows = parse("produto;ceasa;unidade;data;preco;qualidade;horario\n"
                     "Tomate;CEASA-CE;kg;2023-03-29;4,00;TEST;08:15:00-03:00\n", "CEASA")
        self.assertEqual(rows[0]["observedAt"], "2023-03-29T08:15:00-03:00")
        self.assertEqual(rows[0]["quality"], "TEST")

    def test_ambiguous_missing_and_invalid(self):
        for body in (ROW + ROW, "", ROW.replace("4,00", "0"), ROW.replace("4,00", "NaN")):
            with self.assertRaises(ValueError):
                parse(PROHORT + body)
