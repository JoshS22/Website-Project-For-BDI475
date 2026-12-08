#!/usr/bin/env python3
"""Make data/explore_sales.json from data/college_town_home_sales.csv.

This is the data behind the "Explore the data" section. The filters run in the browser, so
the file holds one entry per sale, in compact column form (one list per column, all the
same length, in CSV order), instead of the 8.7 MB CSV.

Rules (see docs/data_description_sheet.md):

- Only sales of $10,000 or more are kept, the same rule as the rest of the site
  ("Some prices are impossible"). Sales under $10,000 are counted in rows_under_min_price.
- A blank is never turned into zero. Missing values are written as -1, and the file says so
  in "missing". Real zeros stay 0 (living_area_sqft is 0 on a few rows, which the page
  treats as "no living area reported").
- days_on_market is contract_date minus list_date, on rows that have both dates, never
  sale_date minus list_date. A row with a blank date, or a contract date before the list
  date, gets -1.
- has_garage, has_basement and has_fireplace: 1 = yes, 0 = no, -1 = blank (not reported).
  A blank is "unknown", never "no".
- Nothing is deduplicated: every row is kept, keyed by listing_id (not stored: the page
  never shows individual homes).
- Each campus area gets a map position: the median latitude and the median longitude of
  its sales in this file, rounded to 5 decimals.

zipcode, county_fips and parcel_number are not used. Every CSV column is read as text.

Run from anywhere:
    python3 scripts/make_explore_data.py
"""

import csv
import json
import statistics
from datetime import date
from pathlib import Path

MIN_SALE_PRICE = 10_000
MISSING = -1

# Living-area slider: the ends are the 1st and 99th percentile of living_area_sqft (rows above 0),
# rounded to the nearest 100 and 50 steps in between. The largest home is 121,392 sq ft, so a
# slider that ran to the true maximum would be unusable. The page treats a handle at an end as
# "no limit"; the number boxes accept any value.
SLIDER_STEP = 50
SLIDER_ROUND = 100

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "college_town_home_sales.csv"
OUTPUT = ROOT / "data" / "explore_sales.json"


def percentile(sorted_values, p):
    """Nearest-rank percentile of an ascending list."""
    k = max(0, min(len(sorted_values) - 1, -(-len(sorted_values) * p // 100) - 1))
    return sorted_values[int(k)]


def flag(text):
    text = (text or "").strip()
    return MISSING if text == "" else int(text)


def whole(text):
    text = (text or "").strip()
    return MISSING if text == "" else int(text)


def main():
    cols = {k: [] for k in (
        "city", "year", "beds", "price", "days_on_market",
        "living_area_sqft", "garage", "basement", "fireplace")}
    universities = {}   # name -> {"cities": set, "lat": [], "lon": []}
    cities = {}         # (city, state) -> university name
    total_rows = 0
    rows_under_min = 0
    year_missing = 0

    with SOURCE.open(newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            total_rows += 1
            price = whole(row["sale_price"])
            if price == MISSING or price < MIN_SALE_PRICE:
                rows_under_min += 1
                continue

            uni = row["university"]
            key = (row["city"], row["state"])
            cities[key] = uni
            u = universities.setdefault(uni, {"lat": [], "lon": []})
            u["lat"].append(float(row["latitude"]))
            u["lon"].append(float(row["longitude"]))

            sale_date = (row["sale_date"] or "").strip()
            year = int(sale_date[:4]) if sale_date else MISSING
            year_missing += year == MISSING

            days = MISSING
            list_text = (row["list_date"] or "").strip()
            contract_text = (row["contract_date"] or "").strip()
            if list_text and contract_text:
                d = (date.fromisoformat(contract_text) - date.fromisoformat(list_text)).days
                days = d if d >= 0 else MISSING

            cols["city"].append(key)           # replaced by an index below
            cols["year"].append(year)
            cols["beds"].append(whole(row["beds"]))
            cols["price"].append(price)
            cols["days_on_market"].append(days)
            cols["living_area_sqft"].append(whole(row["living_area_sqft"]))
            cols["garage"].append(flag(row["has_garage"]))
            cols["basement"].append(flag(row["has_basement"]))
            cols["fireplace"].append(flag(row["has_fireplace"]))

    uni_names = sorted(universities)
    uni_index = {n: i for i, n in enumerate(uni_names)}
    city_keys = sorted(cities, key=lambda k: (uni_index[cities[k]], k))
    city_index = {k: i for i, k in enumerate(city_keys)}
    cols["city"] = [city_index[k] for k in cols["city"]]

    areas = [{
        "name": n,
        "lat": round(statistics.median(universities[n]["lat"]), 5),
        "lon": round(statistics.median(universities[n]["lon"]), 5),
        "sales": len(universities[n]["lat"]),
    } for n in uni_names]
    city_list = [{
        "city": c, "state": s, "label": f"{c}, {s}", "area": uni_index[cities[(c, s)]],
    } for (c, s) in city_keys]

    areas_sqft = sorted(v for v in cols["living_area_sqft"] if v > 0)
    lo = int(round(percentile(areas_sqft, 1) / SLIDER_ROUND) * SLIDER_ROUND)
    hi = int(round(percentile(areas_sqft, 99) / SLIDER_ROUND) * SLIDER_ROUND)

    rows_used = len(cols["price"])
    out = {
        "source": "data/college_town_home_sales.csv",
        "rule": (
            f"Sales of ${MIN_SALE_PRICE:,} or more. Missing values are -1, never 0. "
            "days_on_market is contract_date minus list_date on rows with both dates."
        ),
        "min_sale_price": MIN_SALE_PRICE,
        "missing": MISSING,
        "rows_in_source": total_rows,
        "rows_used": rows_used,
        "rows_under_min_price": rows_under_min,
        "living_area_slider": {"min": lo, "max": hi, "step": SLIDER_STEP},
        "areas": areas,
        "cities": city_list,
        "columns": cols,
    }
    # One line per column keeps the file small and the diffs readable.
    text = "{\n" + ",\n".join(
        f'  {json.dumps(k)}: {json.dumps(v, separators=(",", ":"))}' for k, v in out.items() if k != "columns"
    ) + ',\n  "columns": {\n' + ",\n".join(
        f'    {json.dumps(k)}: {json.dumps(v, separators=(",", ":"))}' for k, v in cols.items()
    ) + "\n  }\n}\n"
    OUTPUT.write_text(text, encoding="utf-8")
    print(f"Wrote {OUTPUT.relative_to(ROOT)}: {rows_used} of {total_rows} rows "
          f"({rows_under_min} under ${MIN_SALE_PRICE:,} left out, {year_missing} without a sale year)")
    print(f"  slider: {lo} to {hi} sq ft")
    for a in areas:
        print(f"  {a['name']}: {a['sales']} sales at {a['lat']}, {a['lon']}")


if __name__ == "__main__":
    main()
