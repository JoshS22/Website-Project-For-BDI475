#!/usr/bin/env python3
"""Write expected results for the final rubric check as JSON on stdout, computed with pandas from the CSV.

scripts/check_rubric.js reads this and drives the page in a headless browser. It never uses the JSON
files the page reads. Q7-Q10 get three random settings each (pass --seed N to repeat a run; the seed
is stored in the output). The Explore and comparison cases are fixed. Needs pandas.
Run: python3 scripts/check_rubric.py [--seed N] > rubric_expected.json
"""
import json
import random
import sys
import pandas as pd
from pathlib import Path

seed = int(sys.argv[sys.argv.index("--seed") + 1]) if "--seed" in sys.argv else random.randrange(10**6)
rng = random.Random(seed)
CSV = Path(__file__).resolve().parent.parent / "data" / "college_town_home_sales.csv"
df = pd.read_csv(CSV, dtype={"zipcode": str, "county_fips": str, "parcel_number": str})
df["label"] = df["city"] + ", " + df["state"]
df["dom"] = (pd.to_datetime(df["contract_date"]) - pd.to_datetime(df["list_date"])).dt.days
sd = pd.to_datetime(df["sale_date"])
df["year"], df["month"] = sd.dt.year, sd.dt.month
valid = df[(df.sale_price >= 10000) & (df.sale_price <= 5000000)]


def half_up(x):
    return int(x + 0.5)


def q7(beds):
    g = valid[valid.beds == beds].groupby("label").sale_price
    med, n = g.median(), g.size()
    return {"settings": {"beds": int(beds)}, "sales": {k: int(n[k]) for k in n.index},
            "median": {k: half_up(med[k]) for k in med.index}}


def q8(lo, hi):
    d = df[(df.sale_price >= max(lo, 10000)) & (df.sale_price <= min(hi, 5000000)) & df.dom.notna()]
    g = d.groupby("label").dom
    med, n = g.median(), g.size()
    return {"settings": {"min": lo, "max": hi}, "sales": {k: int(n[k]) for k in n.index}, "median": {k: float(med[k]) for k in med.index}}


def q9(label, year):
    c = df[(df.label == label) & (df.year == year)].groupby("month").size()
    return {"settings": {"city": label, "year": int(year)}, "counts": [int(c.get(m, 0)) for m in range(1, 13)]}


def q10(campus, budget, beds):
    d = valid[(valid.university == campus) & (valid.sale_price <= budget) & (valid.beds >= beds)]
    return {"settings": {"campus": campus, "budget": budget, "beds": beds}, "n": int(len(d)),
            "median": float(d.miles_to_campus.median()) if len(d) else None}


bed_options = sorted(valid.beds.unique().tolist())
labels = sorted(df.label.unique())
years = sorted(df.year.dropna().unique().astype(int).tolist())
campuses = sorted(df.university.unique())

out = {"seed": seed, "q7": [], "q8": [], "q9": [], "q10": []}
for b in rng.sample(bed_options, 3):
    out["q7"].append(q7(b))
for _ in range(3):
    lo = rng.choice([10000, 50000, 100000, 200000, 300000]); hi = lo + rng.choice([50000, 150000, 400000, 1500000])
    out["q8"].append(q8(lo, hi))
for _ in range(3):
    out["q9"].append(q9(rng.choice(labels), rng.choice(years)))
for _ in range(3):
    out["q10"].append(q10(rng.choice(campuses), rng.choice([150000, 300000, 450000, 700000, 1200000]), rng.choice([1, 2, 3, 4])))


def explore(place="", year=None, beds=None, pmin=None, pmax=None, amin=None, amax=None, garage="any", basement="any", fireplace="any"):
    d = valid
    if place:
        d = d[(d.label == place) | (d.university == place)]
    if year:
        d = d[d.year == int(year)]
    if beds == "6plus":
        d = d[d.beds >= 6]
    elif beds:
        d = d[d.beds == int(beds)]
    if pmin is not None:
        d = d[d.sale_price >= pmin]
    if pmax is not None:
        d = d[d.sale_price <= pmax]
    if amin is not None or amax is not None:
        d = d[d.living_area_sqft > 0]
        if amin is not None:
            d = d[d.living_area_sqft >= amin]
        if amax is not None:
            d = d[d.living_area_sqft <= amax]
    for col, v in (("has_garage", garage), ("has_basement", basement), ("has_fireplace", fireplace)):
        if v == "yes":
            d = d[d[col] == 1]
        elif v == "no":
            d = d[d[col] == 0]
        elif v == "unknown":
            d = d[d[col].isna()]
    dom = d.dom.dropna()
    return {"n": int(len(d)), "median": half_up(d.sale_price.median()) if len(d) else None,
            "dom": float(dom.median()) if len(dom) else None}


cases = [
    {"state": {"place": "University of Florida", "year": "2025", "beds": "3"}},
    {"state": {"place": "Madison, WI", "pmin": 200000, "pmax": 500000, "garage": "yes"}},
    {"state": {"beds": "4", "amin": 1500, "amax": 2500, "basement": "unknown"}},
    {"state": {"place": "University of Georgia", "fireplace": "no"}},
    {"state": {"place": "Davis, CA", "beds": "6plus"}},
]
for c in cases:
    c["expected"] = explore(**c["state"])
out["explore"] = cases
out["explore_features"] = {f: {v: explore(**{f: v})["n"] for v in ("any", "yes", "no", "unknown")}
                           for f in ("garage", "basement", "fireplace")}
out["compare"] = {"a": "University of Illinois Urbana-Champaign", "b": "Ann Arbor, MI"}
for k, p in (("a", out["compare"]["a"]), ("b", out["compare"]["b"])):
    out["compare"][k + "_stats"] = explore(place=p)
json.dump(out, sys.stdout)
