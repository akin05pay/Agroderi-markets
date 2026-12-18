"""Validate a selected CEASA or Prohort series and optionally queue it for review."""
import argparse
import csv
import json
import os
import re
import statistics
import unicodedata
import urllib.request
from collections import defaultdict
from datetime import date, datetime
from decimal import Decimal
from urllib.parse import urlsplit


def slug(value):
    ascii_name = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode()
    return "-".join(ascii_name.lower().split())


def extract(stream, source, url, region, market, product, unit, since):
    if urlsplit(url).scheme != "https" or not urlsplit(url).hostname:
        raise ValueError("Use the HTTPS URL of the original bulletin")
    conab = source == "Conab"
    columns = (["dsc_produto", "dsc_ceasa", "sig_unidade_medida", "data_preco", "preco_diario"]
               if conab else ["produto", "ceasa", "unidade", "data", "preco"])
    reader = csv.DictReader(stream, delimiter=";")
    if not set(columns).issubset(reader.fieldnames or []):
        raise ValueError("Expected columns: " + ", ".join(columns))
    rows = {}
    for record in reader:
        item, center, measure, day, price = (record[k].strip() for k in columns)
        if slug(item) != product or center != market or measure.lower() != unit:
            continue
        day = datetime.strptime(day[:10], "%Y/%m/%d" if conab else "%Y-%m-%d").date()
        if day < since:
            continue
        amount = Decimal(price.replace(",", "."))
        if (day > date.today() or not amount.is_finite() or not 0 < amount < 10**10
                or amount.as_tuple().exponent < -6):
            raise ValueError(f"Invalid observation on line {reader.line_num}")
        # A date is not evidence of midnight. Only use an explicit zoned time.
        clock = (record.get("horario") or "").strip()
        stamp = None
        if clock:
            if not re.fullmatch(r"\d\d:\d\d(:\d\d)?(Z|[+-]\d\d:\d\d)", clock):
                raise ValueError("Expected HH:MM:SS with UTC offset")
            stamp = datetime.fromisoformat(f"{day}T{clock}").isoformat()
        quality = (record.get("qualidade") or "").strip() or "unknown"
        cultivation = slug(record.get("cultivo") or "unknown")
        method = {"organico": "organic", "convencional": "conventional", "unknown": "unknown"}[cultivation]
        key = (day, quality, method)
        if key in rows:
            raise ValueError(f"Ambiguous duplicate on line {reader.line_num}")
        rows[key] = dict(product=product, market=market, unit=unit, source=source,
                         region=region, cultivation=method, quality=quality, url=url, day=day.isoformat(),
                         observedAt=stamp, price=float(amount))
    if not rows:
        raise ValueError("No matching observations")
    return [rows[k] for k in sorted(rows)]


def summary(rows):
    """Compute per-grade statistics without pooling unrelated series."""
    groups = defaultdict(list)
    for row in rows:
        groups[row["cultivation"] + "/" + row["quality"]].append(row["price"])
    return {grade: {"count": len(v), "mean": statistics.fmean(v), "sd": statistics.pstdev(v)}
            for grade, v in groups.items()}


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def submit(endpoint, rows):
    dest = urlsplit(endpoint)
    if dest.scheme != "https" and not (dest.scheme == "http" and dest.hostname in ("localhost", "127.0.0.1")):
        raise ValueError("Use HTTPS outside localhost")
    headers = {"Content-Type": "application/json", "Authorization": "Bearer " + os.environ["ADMIN_TOKEN"]}
    opener = urllib.request.build_opener(NoRedirect)
    for start in range(0, len(rows), 500):
        request = urllib.request.Request(endpoint, json.dumps(rows[start:start+500]).encode(), headers)
        with opener.open(request, timeout=30) as response:
            print(json.load(response))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file")
    parser.add_argument("--source", choices=["Conab", "CEASA"], required=True)
    for field in ("region", "product", "market", "url"):
        parser.add_argument("--" + field, required=True)
    parser.add_argument("--unit", choices=["kg", "un", "dz", "l", "t", "sc50", "sc60", "cx20", "cx22", "arroba15", "cab"], default="kg")
    parser.add_argument("--since", type=date.fromisoformat, required=True)
    parser.add_argument("--encoding")
    parser.add_argument("--submit", help="Explicit URL ending in /api/admin. Default is dry run.")
    args = parser.parse_args()
    encoding = args.encoding or ("latin1" if args.source == "Conab" else "utf-8-sig")
    with open(args.file, encoding=encoding, newline="") as f:
        observations = extract(f, args.source, args.url, args.region, args.market,
                               args.product, args.unit, args.since)
    print(json.dumps(summary(observations), ensure_ascii=False))
    if args.submit:
        submit(args.submit, observations)
