"""Read monthly banana-prata quotations. Dry run unless --submit is supplied."""
import argparse
import json
import re
import time
import urllib.request
from datetime import date
from decimal import Decimal
from pathlib import Path
from urllib.parse import urljoin

from lxml import etree, html

from scripts.ingest import NoRedirect, slug, submit

ROOT = "https://www.agrolink.com.br"
AGENT = "AgroDeriMarkets/1.0"
STATES = "ac al ap am ba ce df es go ma mt ms mg pa pb pr pe pi rj rn rs ro rr sc sp se to".split()
HISTORY = re.compile(
    re.escape(ROOT) + r"/cotacoes/historico/([a-z]{2})/banana-prata(?:-[a-z0-9]+)*/?"
)
MAX_BYTES = 4_000_000


def region(url):
    match = HISTORY.fullmatch(url)
    if not match or match[1] not in STATES:
        raise ValueError("Use the Agrolink banana-prata history URL for a Brazilian state")
    return match[1].upper()


def document(content):
    if not content or len(content) > MAX_BYTES:
        raise ValueError("Missing or oversized page")
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = content.decode("cp1252")
    try:
        return html.fromstring(text, parser=html.HTMLParser(no_network=True))
    except etree.ParserError as exc:
        raise ValueError("Invalid HTML document") from exc


def labels(cells):
    return [" ".join(c.text_content().split()) for c in cells]


def amount(cell):
    if cell in ("", "-", "—", "–"):
        return None
    if not re.fullmatch(r"(?:R\$\s*)?\d{1,10}(?:,\d{1,6})?", cell):
        raise ValueError("Unrecognized Brazilian price format")
    number = Decimal(cell.removeprefix("R$").strip().replace(",", "."))
    if number <= 0:
        raise ValueError("Non-positive quote")
    return float(number)


def parse_history(content, url, since):
    uf = region(url)
    page = document(content)
    for link in page.xpath('//link[@rel="canonical"]/@href'):
        if urljoin(url, link).rstrip("/") != url.rstrip("/"):
            raise ValueError("Source differs from canonical URL")
    headings = labels(page.xpath("//title|//h1|//table/caption"))
    # Reject other varieties, packages and conversions. Only accept an explicit kg basis.
    titles = [slug(h) for h in headings if "banana-prata" in slug(h)]
    if not any(re.search(r"\bbanana-prata[\s/()\-]*(?:r\$/)?(?:1-?)?kg\b", h)
               for h in titles):
        raise ValueError("Missing explicit banana-prata kg heading")
    if any(re.search(r"\b(?:caixa|cx|saca|duzia|organica)\b|\b(?:[2-9]|\d{2,})-?kg\b", h)
           for h in titles):
        raise ValueError("Unexpected package or grade")
    matches = []
    for table in page.xpath("//table"):
        rows = table.xpath("./thead/tr|./tbody/tr|./tr")
        if not rows:
            continue
        header = [slug(v) for v in labels(rows[0].xpath("./th|./td"))]
        if all(header.count(k) == 1 for k in ("mes/ano", "estadual", "nacional")):
            matches.append((header, rows[1:]))
    if len(matches) != 1:
        raise ValueError("No unique monthly price table")
    header, rows = matches[0]
    observations = {}
    for row in rows:
        cells = labels(row.xpath("./td|./th"))
        if len(cells) != len(header):
            raise ValueError("Unexpected table structure")
        match = re.fullmatch(r"(0[1-9]|1[0-2])/(\d{4})", cells[header.index("mes/ano")])
        if not match:
            raise ValueError("Expected MM/YYYY")
        period = date(int(match[2]), int(match[1]), 1)
        if period > date.today():
            raise ValueError("Future period")
        if period < since or period == date.today().replace(day=1):
            continue
        for field, area in [("estadual", uf), ("nacional", "BR")]:
            price = amount(cells[header.index(field)])
            if price is None:
                continue
            key = (period, area)
            if key in observations:
                raise ValueError("Duplicate period and geography")
            observations[key] = dict(
                product="banana-prata", market=f"Agrolink-{area}", region=area,
                source="Agrolink", url=url, unit="kg", quality="unknown", cultivation="unknown",
                frequency="month", day=period.isoformat()[:7], observedAt=None, price=price,
            )
    if not observations:
        raise ValueError("No observations in range")
    return [observations[k] for k in sorted(observations)]


def fetch(url):
    request = urllib.request.Request(url, headers={"User-Agent": AGENT})
    with urllib.request.build_opener(NoRedirect).open(request, timeout=20) as response:
        if response.status != 200:
            raise ValueError("Incomplete response")
        data = response.read(MAX_BYTES + 1)
        if len(data) > MAX_BYTES:
            raise ValueError("Oversized response")
        return data


def collect(url, state, since):
    from protego import Protego

    robots = fetch(ROOT + "/robots.txt").decode("utf-8-sig")
    if not re.search(r"(?im)^\s*user-agent\s*:", robots):
        raise ValueError("Could not verify robots.txt")
    rules = Protego.parse(robots)
    delay = max(3, rules.crawl_delay(AGENT) or 0)
    rate = rules.request_rate(AGENT)
    if rate:
        delay = max(delay, rate.seconds / rate.requests)

    def allowed_page(link):
        if not rules.can_fetch(link, AGENT):
            raise ValueError("Disallowed by robots.txt")
        time.sleep(delay)
        return fetch(link)

    if not url:
        catalog = document(allowed_page(ROOT + "/cotacoes/"))
        candidates = {urljoin(ROOT + "/cotacoes/", href) for href in catalog.xpath("//a/@href")}
        matches = [link for link in candidates if HISTORY.fullmatch(link)
                   and region(link) == state.upper()]
        if len(matches) != 1:
            raise ValueError("No unique history link in catalog. Supply --url from the portal.")
        url = matches[0]
    region(url)
    return parse_history(allowed_page(url), url, since)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", help="Exact public history link from the publisher")
    parser.add_argument("--state", choices=STATES, help="Look for one link in the public catalog")
    parser.add_argument("--html", type=Path, help="Read a previously saved page without fetching it")
    parser.add_argument("--since", default="2015-01", help="First month, YYYY-MM")
    parser.add_argument("--submit", help="Explicit trusted AgroDeri /api/admin endpoint")
    args = parser.parse_args()
    if bool(args.state) == bool(args.url) or (args.html and not args.url):
        parser.error("Choose --state or --url. Offline mode requires --url.")
    try:
        if args.url:
            region(args.url)
        since = date.fromisoformat(args.since + "-01")
        if args.html:
            with args.html.open("rb") as f:
                rows = parse_history(f.read(MAX_BYTES + 1), args.url, since)
        else:
            rows = collect(args.url, args.state, since)
        if args.submit:
            submit(args.submit, rows)
        else:
            print(json.dumps(rows, ensure_ascii=False, indent=2))
    except (ValueError, OSError) as exc:
        parser.exit(1, f"Agrolink: {exc}\n")


if __name__ == "__main__":
    main()
