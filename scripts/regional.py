"""Snapshot of secondary references for review only. Never writes to approved series."""
import json
import math
import re
import unicodedata
from datetime import datetime, date
from pathlib import Path
from urllib.request import urlopen
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
TODAY = datetime.now(ZoneInfo("America/Sao_Paulo")).date()
SOURCE = "https://raw.githubusercontent.com/PINOKIIO4444/informativo-agro/HEAD/"
VIX = "https://raw.githubusercontent.com/Natan-027/CotacaoVIX/HEAD/docs/cotacao.json"
PLACES = "bh campinas cascavel cwb df dfat foz go londrina maringa poa recife rj sc vitoria".split()
IDS = re.findall(r'^  "?([a-z-]+)"?: \[', (ROOT / "src/lib/products.ts").read_text().split("} as const")[0], re.M)
ALIASES = {"boi":"boi-gordo", "suino":"suinos", "farelo":"farelo-de-soja",
           "vaca":"bovinos", "novilha":"bovinos", "laranja_pera":"laranja-pera"}


def match(label, variety):
    name = unicodedata.normalize("NFKD", label + " " + (variety or ""))
    name = re.sub("[^a-z]+", "-", name.encode("ascii", "ignore").decode().lower()).strip("-")
    if name.startswith(("milho-", "feijao-vagem", "batata-baroa", "couve-flor", "couve-brocolis")):
        return next((k for k in ["milho-verde", "couve-flor"] if name.startswith(k)), None)
    if name.startswith(("tomate-de-arvore", "manga-de", "alho-poro", "batata-salsa")):
        return None
    return next((k for k in sorted(IDS, key=len, reverse=True)
                 if name == k or name.startswith(k + "-")), None)


def collect(read):
    rows = []

    def add(product, day, label, area, source, price, unit, url, **extra):
        if (product not in IDS or not all([day, label, area, source, unit])
                or type(price) not in (float, int) or not math.isfinite(price)
                or price <= 0 or date.fromisoformat(day) > TODAY):
            return
        rows.append(dict(product=product, day=day, label=label, area=area, source=source,
                         price=price, unit=unit, url=url, **extra))

    vix = read(VIX)
    if vix["completo"]:
        for r in vix["itens"]:
            add(match(r["produto"], None), vix["data"], r["produto"], vix["mercado"],
                "CotacaoVIX", r["preco"], r["embalagem"], VIX)
    for place in PLACES:
        url = SOURCE + "horti/boletins/" + place + ".json"
        d = read(url)
        if d["interpolacao"] or (place == "vitoria" and vix["completo"] and vix["data"] >= d["ultima"]):
            continue
        for r in d["registros"]:
            if r["data"] != d["ultima"] or r.get("sem_cotacao"):
                continue
            add(match(r["produto"], r.get("variedade")), r["data"], r["produto"],
                r["praca"] + " · " + r["uf"], r["fonte"], r.get("comum"), r.get("embalagem"), url,
                variety=r.get("variedade"), grade=r.get("classificacao"), origin=r.get("url"),
                series=r.get("serie"), flags=r.get("flags"))
    url = SOURCE + "data.json"
    for item in read(url)["items"]:
        key = item["key"]
        future = key in ("fut_boi", "fut_milho")
        if item.get("contract") and not future:
            continue
        prefix = key.removeprefix("fut_").split("_")[0]
        product = ALIASES.get(key, ALIASES.get(prefix, prefix))
        if not item["unit"].startswith("R$/"):
            continue
        add(product, item["d"], item["name"], item["sub"], item["src"], item["v"],
            item["unit"], url, contract=item.get("contract"), series=key)
    if not rows:
        raise ValueError("Empty snapshot")
    return sorted(rows, key=lambda r: r["day"], reverse=True)


def fetch(url):
    with urlopen(url, timeout=45) as response:
        return json.load(response)


if __name__ == "__main__":
    data = collect(fetch)
    path = ROOT / "data/regional.json"
    path.with_suffix(".tmp").write_text(json.dumps(data, ensure_ascii=False, allow_nan=False))
    path.with_suffix(".tmp").replace(path)
