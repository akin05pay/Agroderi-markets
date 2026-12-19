"""Import published SDE wholesale modes without touching the approved database."""
import json
import re
import subprocess
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path
from urllib.parse import urljoin
from urllib.request import urlopen
from zoneinfo import ZoneInfo

INDEX = "https://www.ba.gov.br/sde/boletim-informativo-ceasa-periodo-eleitoral"
FILE = Path(__file__).resolve().parents[1] / "data/salvador.json"
ZONE = ZoneInfo("America/Bahia")
MONTHS = "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split()
ITEMS = {"TOMATE EXTRA": ("tomate", "EXTRA"), "OVOS BRANCOS EXTRA": ("ovos", "BRANCOS EXTRA")}


def download(url):
    with urlopen(url, timeout=35) as response:
        return response.read(5_000_001)


def parse(text, url, collected):
    if not all(k in text for k in ("SALVADOR - BA", "ATACADO", "MAIS COMUM")):
        raise ValueError("Unrecognized bulletin")
    dates = re.findall(r",\s+(\d{1,2})\s+([a-zç]+),\s+(\d{4})", text)
    if len(set(dates)) != 1:
        raise ValueError("Missing or conflicting reference dates")
    d, month, y = dates[0]
    day = datetime(int(y), MONTHS.index(month)+1, int(d)).date()
    if day > collected.astimezone(ZONE).date():
        raise ValueError("Future date")
    rows = []
    for label, (product, grade) in ITEMS.items():
        lines = [line.strip() for line in text.splitlines() if line.strip().startswith(label+" ")]
        if len(lines) != 1:
            continue
        parts = re.split(r"\s{2,}", lines[0])
        if len(parts) < 6 or parts[0] != label or not parts[1].startswith("CX"):
            continue
        if not all(re.fullmatch(r"\d+,\d{2}", x) for x in parts[3:6]):
            continue
        low, mode, high = [int(Decimal(x.replace(",", "."))*100) for x in parts[3:6]]
        if not 0 < low <= mode <= high:
            continue
        rows.append(dict(product=product, grade=grade, market="CEASA Salvador · BA",
                         stage="atacado", unit=parts[1], currency="BRL", cents=mode,
                         day=str(day), source="SDE-BA", url=url, publishedAt=None,
                         collectedAt=collected.isoformat(), status="pending"))
    if not rows:
        raise ValueError("No valid prices")
    return rows


def merge(history, incoming):
    result = list(history)
    for row in incoming:
        key = ("product", "grade", "market", "day", "source")
        previous = next((r for r in reversed(result) if all(r[k] == row[k] for k in key)), None)
        if previous and all(previous[k] == row[k] for k in row if k != "collectedAt"):
            continue
        result.append(row)
    return result


def refresh(path=FILE, fetch=download):
    history = json.loads(path.read_text()) if path.exists() else []
    urls = list(dict.fromkeys(re.findall(r'href="(/sde/sites/site-sde/files/[^"]+\.pdf)"',
                                          fetch(INDEX).decode())))
    if not urls:
        raise ValueError("No bulletin links")
    failures = []
    valid = 0
    for link in reversed(urls[:8]):
        url = urljoin(INDEX, link)
        try:
            pdf = fetch(url)
            if len(pdf) > 5_000_000 or not pdf.startswith(b"%PDF"):
                raise ValueError("Invalid PDF")
            text = subprocess.run(["pdftotext", "-layout", "-", "-"], input=pdf,
                                  stdout=subprocess.PIPE, check=True, timeout=15).stdout.decode()
            rows = parse(text, url, datetime.now(timezone.utc))
            valid += 1
            history = merge(history, rows)
            print(url, [(r["day"], r["product"], r["cents"], r["unit"]) for r in rows])
            if len(rows) != len(ITEMS):
                failures.append(url)
        except (ValueError, OSError, subprocess.SubprocessError) as exc:
            print(url, exc)
            failures.append(url)
    if not valid:
        raise RuntimeError(f"No valid bulletin: {failures}")
    if history:
        tmp = path.with_suffix(".tmp")
        tmp.write_text(json.dumps(history, ensure_ascii=False, indent=2)+"\n")
        tmp.replace(path)
    if failures:
        print("Falha parcial ou total. Dados válidos preservados.", failures)



if __name__ == "__main__":
    refresh()
