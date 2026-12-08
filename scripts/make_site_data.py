#!/usr/bin/env python3
"""Make data/sales_compact.json from data/college_town_home_sales.csv.

One small file with only the columns the browser needs, for ALL rows (35,442), because
some questions (Q2, Q3, Q9) use every row, including the impossible prices.

Layout: column arrays, so each key is written once. Row i is the i-th entry of every array.
- city_state: "city, state" (18 values), stored as an index into `lookups.city_state`.
- university: the campus area (11 values), stored as an index into `lookups.university`.
- Dates are "YYYY-MM-DD" text. has_* columns are 0/1.
- A blank in the CSV is null in the JSON. A blank is never turned into 0.
- Nothing is deduplicated or filtered. listing_id is the key.

Run from anywhere:
    python3 scripts/make_site_data.py
"""

import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "college_town_home_sales.csv"
OUTPUT = ROOT / "data" / "sales_compact.json"

# Output key -> (CSV column, kind)
COLUMNS = [
    ("listing_id", "listing_id", "text"),
    ("city_state", None, "lookup"),
    ("university", "university", "lookup"),
    ("sale_price", "sale_price", "int"),
    ("sale_date", "sale_date", "text"),
    ("list_date", "list_date", "text"),
    ("contract_date", "contract_date", "text"),
    ("beds", "beds", "int"),
    ("baths", "baths", "float"),
    ("living_area_sqft", "living_area_sqft", "int"),
    ("year_built", "year_built", "int"),
    ("miles_to_campus", "miles_to_campus", "float"),
    ("latitude", "latitude", "float"),
    ("longitude", "longitude", "float"),
    ("has_garage", "has_garage", "int"),
    ("has_basement", "has_basement", "int"),
    ("has_fireplace", "has_fireplace", "int"),
    ("tax_annual_amount", "tax_annual_amount", "float"),
]


def convert(text, kind):
    text = (text or "").strip()
    if text == "":
        return None
    if kind == "int":
        return int(float(text))
    if kind == "float":
        value = float(text)
        return int(value) if value.is_integer() else value
    return text


def main():
    lookups = {"city_state": [], "university": []}
    index = {"city_state": {}, "university": {}}
    cols = {key: [] for key, _, _ in COLUMNS}
    n = 0

    # Everything is read as text first, so no value is guessed at by the reader.
    with SOURCE.open(newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            n += 1
            for key, column, kind in COLUMNS:
                if kind == "lookup":
                    value = (row["city"] + ", " + row["state"]) if key == "city_state" else row[column]
                    if value not in index[key]:
                        index[key][value] = len(lookups[key])
                        lookups[key].append(value)
                    cols[key].append(index[key][value])
                else:
                    cols[key].append(convert(row[column], kind))

    for key in lookups:
        # Sort the lookup lists so the file is the same on every run.
        order = sorted(range(len(lookups[key])), key=lambda i: lookups[key][i])
        remap = {old: new for new, old in enumerate(order)}
        lookups[key] = [lookups[key][i] for i in order]
        cols[key] = [remap[i] for i in cols[key]]

    out = {
        "source": "data/college_town_home_sales.csv",
        "rows": n,
        "notes": "Column arrays: row i is entry i of every array in `columns`. "
                 "city_state and university are indexes into `lookups`. null = blank in the CSV.",
        "lookups": lookups,
        "columns": cols,
    }
    OUTPUT.write_text(json.dumps(out, separators=(",", ":")) + "\n", encoding="utf-8")
    size = OUTPUT.stat().st_size
    print(f"Wrote {OUTPUT.relative_to(ROOT)}: {n} rows, {len(lookups['city_state'])} cities, "
          f"{len(lookups['university'])} campus areas, {size / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
