#!/usr/bin/env python3
"""Make data/sales_compact.json from data/college_town_home_sales.csv.

The page loads this one file and computes every number in the browser. It holds one row per
sale (all 35,442, nothing filtered or deduplicated), only the columns the page needs, stored
as parallel lists to keep the file small:

- listing_id (text key), address_street, city, state, university, miles_to_campus
- list_date, contract_date, sale_date (YYYY-MM-DD text, or null when blank)
- sale_price (whole dollars), tax_annual_amount (or null when blank)

city, state and university are stored as numbers that index the "cities", "states" and "universities" lists.
Every value is copied as it is in the CSV: no price rule is applied here. The page applies it.

Run from anywhere:
    python3 scripts/make_sales_compact.py
"""

import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "college_town_home_sales.csv"
OUTPUT = ROOT / "data" / "sales_compact.json"


def text_or_none(value):
    value = (value or "").strip()
    return value if value else None


def number_or_none(value):
    value = (value or "").strip()
    if not value:
        return None
    number = float(value)
    return int(number) if number == int(number) else number


def main():
    # Every column is read as text (csv module), so ids keep their leading zeros.
    with SOURCE.open(newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))

    cities = sorted({r["city"] for r in rows})
    states = sorted({r["state"] for r in rows})
    universities = sorted({r["university"] for r in rows})
    city_index = {c: i for i, c in enumerate(cities)}
    state_index = {s: i for i, s in enumerate(states)}
    uni_index = {u: i for i, u in enumerate(universities)}

    out = {
        "source": "data/college_town_home_sales.csv",
        "rows": len(rows),
        "cities": cities,
        "states": states,
        "universities": universities,
        "listing_id": [r["listing_id"] for r in rows],
        "address_street": [r["address_street"] for r in rows],
        "city": [city_index[r["city"]] for r in rows],
        "state": [state_index[r["state"]] for r in rows],
        "university": [uni_index[r["university"]] for r in rows],
        "miles_to_campus": [number_or_none(r["miles_to_campus"]) for r in rows],
        "list_date": [text_or_none(r["list_date"]) for r in rows],
        "contract_date": [text_or_none(r["contract_date"]) for r in rows],
        "sale_date": [text_or_none(r["sale_date"]) for r in rows],
        "sale_price": [number_or_none(r["sale_price"]) for r in rows],
        "tax_annual_amount": [number_or_none(r["tax_annual_amount"]) for r in rows],
    }
    OUTPUT.write_text(json.dumps(out, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Wrote {OUTPUT.relative_to(ROOT)}: {len(rows)} rows, "
          f"{len(cities)} cities, {len(states)} states, {len(universities)} universities, "
          f"{OUTPUT.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
