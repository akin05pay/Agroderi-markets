"""Build the historical demo from two pinned public spreadsheets, never forecasts."""
import hashlib
import json
import sys
from collections import defaultdict
from pathlib import Path

import openpyxl

PRODUCTS = ["TOMATE", "BATATA", "CENOURA", "BANANA PRATA", "ABACATE", "CEBOLA",
            "MANGA", "MORANGO", "LARANJA PERA", "UVA ITALIA", "ALFACE", "ALHO",
            "ABACAXI", "MELANCIA", "PEPINO", "BETERRABA"]
SOURCES = [
    ("thalisreboucas/Previsao_ceasa_ce/af98257704aa98d3b06cba6d8832b8b6b025adf2/Dados_Ceasa_Preco.xlsx",
     "6b4c207339d820025a86e1440e4f54f5bf85f09acad972504aed6b5f51c685e6"),
    ("SeignerAfonso/Pre-os-2005a2021/686dbe8d274322841519bf7b3f6cb0fd36931270/SerieTemporalPre%C3%A7oProduto.xlsx",
     "8620e6909866f5667ee5ecc2d2046b858deccd6b644c385e899539ace04ff24f"),
]


def read(path, index):
    if hashlib.sha256(Path(path).read_bytes()).hexdigest() != SOURCES[index][1]:
        raise ValueError("Unexpected spreadsheet")
    return openpyxl.load_workbook(path, read_only=True, data_only=True)


def build(ce, rj):
    daily = defaultdict(lambda: defaultdict(list))
    for _, name, unit, price, day, *_ in read(ce, 0)["DW"].iter_rows(min_row=2, values_only=True):
        if name in PRODUCTS and day.year >= 2020:
            daily[name, unit.lower()][day.date().isoformat()].append(price)
    rows = list(read(rj, 1).active.values)
    series = []
    for (name, unit), days in daily.items():
        product = name.lower().replace(" ", "-")
        points = [[d, v[0]] for d, v in sorted(days.items()) if len(v) == 1 and v[0] and v[0] > 0]
        series.append(dict(product=product, market="CEASA-CE", region="CE", unit=unit,
                           source="Conab · DW", url="https://raw.githubusercontent.com/" + SOURCES[0][0],
                           frequency="day", points=points))
        if unit != "kg" or name == "ALHO":
            continue
        col = rows[0].index(name.replace("ITALIA", "ITÁLIA"))
        monthly = []
        for i, row in enumerate(rows[2:206]):
            if i >= 180 and row[col] and row[col] > 0:
                monthly.append([f"{2005+i//12}-{1+i%12:02d}", row[col]])
        series.append(dict(product=product, market="CEASA-RJ", region="RJ", unit=unit,
                           source="CEASA-RJ · SeignerAfonso", url="https://raw.githubusercontent.com/" + SOURCES[1][0],
                           frequency="month", points=monthly))
    Path("data/archive.json").write_text(json.dumps(series, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    build(*sys.argv[1:])
