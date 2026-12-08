#!/usr/bin/env python3
"""Write the expected Q7-Q10 results, computed with pandas straight from the CSV, as JSON on stdout.

scripts/check_interactive.js drives the page in a headless browser and compares what the page
shows with this output. This script does not use data/interactive_sales_rows.json, so the page's
own data file is checked too. Needs pandas. Run: python3 scripts/check_interactive.py > expected.json
"""
import json
import sys
import pandas as pd
from pathlib import Path

CSV = Path(__file__).resolve().parent.parent / "data" / "college_town_home_sales.csv"
df = pd.read_csv(CSV, dtype={"zipcode": str, "county_fips": str, "parcel_number": str})
df["label"] = df["city"] + ", " + df["state"]
df["dom"] = (pd.to_datetime(df["contract_date"]) - pd.to_datetime(df["list_date"])).dt.days
sd = pd.to_datetime(df["sale_date"])
df["year"], df["month"] = sd.dt.year, sd.dt.month
inscope = df[(df.sale_price >= 10000) & (df.sale_price <= 5000000)]


def half_up(x):
    return int(x + 0.5)


def q7(beds):
    g = inscope[inscope.beds == beds].groupby("label").sale_price
    med, n = g.median(), g.size()
    return {"sales": {k: int(n[k]) for k in n.index}, "median": {k: half_up(med[k]) for k in med.index},
            "median_exact": {k: float(med[k]) for k in med.index}}


def q8(lo, hi):
    d = df[(df.sale_price >= max(lo, 10000)) & (df.sale_price <= min(hi, 5000000)) & df.dom.notna()]
    g = d.groupby("label").dom
    med, n = g.median(), g.size()
    return {"sales": {k: int(n[k]) for k in n.index}, "median": {k: float(med[k]) for k in med.index}}


def q9(label, year):
    d = df[(df.label == label) & (df.year == year)]
    c = d.groupby("month").size()
    return [int(c.get(m, 0)) for m in range(1, 13)]


def q10(campus, budget, beds):
    d = inscope[(inscope.university == campus) & (inscope.sale_price <= budget) & (inscope.beds >= beds)]
    return {"n": int(len(d)), "median": float(d.miles_to_campus.median()) if len(d) else None}


out = {
    "q7": {str(b): q7(b) for b in sorted(inscope.beds.unique())},
    "q8": {"400000": q8(10000, 400000), "99000000": q8(10000, 99000000), "all": q8(10000, 5000000),
           "wide": q8(0, 99000000), "mid": q8(200000, 300000)},
    "q8_facts": {
        "n_exactly_400000_with_dom": int(((df.sale_price == 400000) & df.dom.notna()).sum()),
        "n_over_5m_with_dom": int(((df.sale_price > 5000000) & df.dom.notna()).sum()),
        "n_under_10k_with_dom": int(((df.sale_price < 10000) & df.dom.notna()).sum()),
        "n_le_400000_with_dom": int(((df.sale_price >= 10000) & (df.sale_price <= 400000) & df.dom.notna()).sum()),
        "n_le_399999_with_dom": int(((df.sale_price >= 10000) & (df.sale_price <= 399999) & df.dom.notna()).sum()),
        "n_no_cap_with_dom": int(((df.sale_price >= 10000) & df.dom.notna()).sum()),  # includes the over-$5M sales
        "n_all_with_dom": int(df.dom.notna().sum()),
    },
    "q9": {"Champaign, IL|2025": q9("Champaign, IL", 2025), "Gainesville, FL|2024": q9("Gainesville, FL", 2024),
           "Pittsboro, NC|2026": q9("Pittsboro, NC", 2026), "all_labels": sorted(df.label.unique().tolist())},
    "q10": {
        "Illinois|500000|3": q10("University of Illinois Urbana-Champaign", 500000, 3),
        "Davis|1200000|4": q10("University of California, Davis", 1200000, 4),
        "Madison|99000000|0": q10("University of Wisconsin-Madison", 99000000, 0),
        "none|50000|6": q10("University of Michigan", 50000, 6),
    },
}
json.dump(out, sys.stdout)
