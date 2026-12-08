#!/usr/bin/env python3
"""Make data/sales_table.json from data/college_town_home_sales.csv.

The row-level file behind the comparison and the sortable results table.

Rows kept: sales with a sale_price from $10,000 to $5,000,000, inclusive (the price rule).
Nothing is deduplicated: every row is kept, keyed by listing_id.

Each row holds only the columns the page shows or computes from:
  listing_id, address_street, city (index into `cities`), university (index into
  `universities`), sale_date, sale_price, beds, baths, living_area_sqft,
  miles_to_campus, days_on_market.

- days_on_market is contract_date minus list_date, in days, and is null unless BOTH dates
  exist. A blank date is never treated as zero.
- Any blank value is null. A living_area_sqft of 0 is impossible (see
  docs/data_description_sheet.md, "A few values are impossible on their face"), so it is
  written as null.

The `meta` block holds the counts the Data and methods section quotes, so the page never
types a number by hand.

Run from anywhere:
    python3 scripts/make_sales_table.py
"""

import csv
import json
from datetime import date
from pathlib import Path

MIN_SALE_PRICE = 10_000
MAX_SALE_PRICE = 5_000_000

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "college_town_home_sales.csv"
OUTPUT = ROOT / "data" / "sales_table.json"

COLUMNS = [
    "listing_id", "address_street", "city", "university", "sale_date", "sale_price",
    "beds", "baths", "living_area_sqft", "miles_to_campus", "days_on_market",
]


def text(value):
    value = (value or "").strip()
    return value or None


def number(value, as_int=False):
    value = text(value)
    if value is None:
        return None
    return int(value) if as_int else float(value)


def main():
    # Every column is read as text, so nothing is changed by the reader.
    with SOURCE.open(newline="", encoding="utf-8") as f:
        source_rows = list(csv.DictReader(f))

    cities, universities = [], []
    rows = []
    both_dates = 0
    under = over = 0
    max_price = 0
    min_price = None
    features = {k: {"yes": 0, "no": 0, "blank": 0} for k in ("has_garage", "has_basement", "has_fireplace")}
    q6_rows = 0
    address_counts = {}

    for r in source_rows:
        price = int(r["sale_price"])
        max_price = max(max_price, price)
        min_price = price if min_price is None else min(min_price, price)
        key = (r["address_street"], r["city"], r["state"], r["zipcode"])
        address_counts[key] = address_counts.get(key, 0) + 1

        if price < MIN_SALE_PRICE:
            under += 1
            continue
        if price > MAX_SALE_PRICE:
            over += 1
            continue

        for k, tally in features.items():
            v = text(r[k])
            tally["blank" if v is None else ("yes" if v == "1" else "no")] += 1

        tax = number(r["tax_annual_amount"])
        if tax is not None and 0 < tax < 0.10 * price:
            q6_rows += 1

        city = f'{r["city"]}, {r["state"]}'
        if city not in cities:
            cities.append(city)
        if r["university"] not in universities:
            universities.append(r["university"])

        days = None
        if text(r["list_date"]) and text(r["contract_date"]):
            days = (date.fromisoformat(r["contract_date"]) - date.fromisoformat(r["list_date"])).days
            both_dates += 1

        area = number(r["living_area_sqft"], as_int=True)
        rows.append([
            r["listing_id"],
            r["address_street"],
            city,
            r["university"],
            text(r["sale_date"]),
            price,
            number(r["beds"], as_int=True),
            number(r["baths"]),
            area if area else None,
            number(r["miles_to_campus"]),
            days,
        ])

    cities.sort()
    universities.sort()
    ci = {c: i for i, c in enumerate(cities)}
    ui = {u: i for i, u in enumerate(universities)}
    for row in rows:
        row[2] = ci[row[2]]
        row[3] = ui[row[3]]
    rows.sort(key=lambda row: row[0])

    shared_rows = sum(n for n in address_counts.values() if n > 1)
    shared_addresses = sum(1 for n in address_counts.values() if n > 1)

    out = {
        "source": "data/college_town_home_sales.csv",
        "rule": f"sale_price from ${MIN_SALE_PRICE:,} to ${MAX_SALE_PRICE:,}, inclusive",
        "columns": COLUMNS,
        "cities": cities,
        "universities": universities,
        "meta": {
            "min_sale_price": MIN_SALE_PRICE,
            "max_sale_price": MAX_SALE_PRICE,
            "rows_in_source": len(source_rows),
            "rows_used": len(rows),
            "rows_under_min": under,
            "rows_over_max": over,
            "lowest_sale_price": min_price,
            "highest_sale_price": max_price,
            "rows_with_both_dates": both_dates,
            "unique_listing_ids": len({r["listing_id"] for r in source_rows}),
            "rows_sharing_an_address": shared_rows,
            "addresses_shared": shared_addresses,
            "tax_rule_rows": q6_rows,
            "features": features,
        },
        "rows": rows,
    }
    OUTPUT.write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {OUTPUT.relative_to(ROOT)}: {len(rows)} of {len(source_rows)} rows "
          f"({under} under ${MIN_SALE_PRICE:,}, {over} over ${MAX_SALE_PRICE:,} left out)")


if __name__ == "__main__":
    main()
