#!/usr/bin/env python3
"""Write data/interactive_sales_rows.json: one compact row per sale, for the interactive Q7-Q10 sections.

The page filters and takes medians in the browser every time a setting changes, so it needs
row-level values, not finished medians. This keeps only the seven columns those sections use,
so the page loads a small file instead of the 8.7 MB CSV. Nothing is filtered or rounded here:
every row of the CSV is kept, and the price rule ($10,000 to $5,000,000) is applied by the page.

Columns (parallel lists, one entry per CSV row, in CSV order):
  city      index into the "cities" list, which holds labels like "Champaign, IL"
  campus    index into the "campuses" list (the `university` column)
  beds      bedrooms
  price     sale_price in dollars
  dom       days on market = contract_date - list_date, or null when either date is blank
            (a blank is never treated as zero)
  year      year of sale_date, or null when sale_date is blank
  month     month of sale_date (1-12), or null when sale_date is blank
  miles     miles_to_campus

zipcode, county_fips and parcel_number are not used, but are read as text like everywhere else.
Standard library only. Run from anywhere: python3 scripts/make_interactive_rows.py
"""
import csv
import json
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "college_town_home_sales.csv"
OUT = ROOT / "data" / "interactive_sales_rows.json"


def parse_date(text):
    return date.fromisoformat(text) if text else None


def main():
    cities, campuses = [], []
    cols = {k: [] for k in ("city", "campus", "beds", "price", "dom", "year", "month", "miles")}
    with SRC.open(newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):  # every field is read as text
            label = row["city"] + ", " + row["state"]
            if label not in cities:
                cities.append(label)
            if row["university"] not in campuses:
                campuses.append(row["university"])
            listed, contract, sold = (parse_date(row[k]) for k in ("list_date", "contract_date", "sale_date"))
            cols["city"].append(cities.index(label))
            cols["campus"].append(campuses.index(row["university"]))
            cols["beds"].append(int(row["beds"]))
            cols["price"].append(int(row["sale_price"]))
            cols["dom"].append((contract - listed).days if listed and contract else None)
            cols["year"].append(sold.year if sold else None)
            cols["month"].append(sold.month if sold else None)
            cols["miles"].append(float(row["miles_to_campus"]))
    cities_sorted = sorted(cities)
    remap = [cities_sorted.index(c) for c in cities]
    cols["city"] = [remap[i] for i in cols["city"]]
    campuses_sorted = sorted(campuses)
    remap = [campuses_sorted.index(c) for c in campuses]
    cols["campus"] = [remap[i] for i in cols["campus"]]
    out = {"rows": len(cols["price"]), "cities": cities_sorted, "campuses": campuses_sorted, **cols}
    OUT.write_text(json.dumps(out, separators=(",", ":")) + "\n", encoding="utf-8")
    print("wrote", OUT.relative_to(ROOT), out["rows"], "rows")


if __name__ == "__main__":
    main()
