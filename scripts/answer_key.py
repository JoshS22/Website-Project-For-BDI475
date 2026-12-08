#!/usr/bin/env python3
"""Make docs/answer_key.json (Q1-Q6) from data/college_town_home_sales.csv.

Rules (whole site):
- Valid price: sale_price from $10,000 to $5,000,000, inclusive.
- City = city + ", " + state (18 values). Campus area = the `university` column (11 values).
- Days on market = contract_date minus list_date, in days, only on rows with BOTH dates.
- Year comes from sale_date. Medians are used unless a question asks for a mean.
- listing_id is the key; nothing is deduplicated. Every tied city or campus area is reported.

Q1 and Q5 are cross-checked with SQL on data/college_town_home_sales.sqlite.

Run from anywhere:
    python3 scripts/answer_key.py
"""

import csv
import json
import sqlite3
import statistics
from datetime import date
from fractions import Fraction
from pathlib import Path

LOW, HIGH = 10_000, 5_000_000
ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "college_town_home_sales.csv"
SQLITE = ROOT / "data" / "college_town_home_sales.sqlite"
OUTPUT = ROOT / "docs" / "answer_key.json"


def valid(price):
    return LOW <= price <= HIGH


def med(values):
    m = statistics.median(values)  # exact for ints: an int or x.5
    return int(m) if float(m).is_integer() else float(m)


def mean(values):
    return float(Fraction(sum(values), len(values)))


def extremes(table, key, largest=True):
    """Every entry tied for the largest (or smallest) value of `key`."""
    best = max(r[key] for r in table) if largest else min(r[key] for r in table)
    return [r for r in table if r[key] == best]


def sql_medians(con, group_expr, value_expr, where):
    """Median per group, computed in SQL (SQLite has no MEDIAN, so use row numbers)."""
    q = f"""
    WITH t AS (
      SELECT {group_expr} AS g, {value_expr} AS v,
             ROW_NUMBER() OVER (PARTITION BY {group_expr} ORDER BY {value_expr}) AS rn,
             COUNT(*)     OVER (PARTITION BY {group_expr}) AS n
      FROM home_sales WHERE {where})
    SELECT g, AVG(v) FROM t WHERE rn IN ((n + 1) / 2, (n + 2) / 2) GROUP BY g"""
    return {g: (int(v) if float(v).is_integer() else float(v)) for g, v in con.execute(q)}


def main():
    rows = []
    with SOURCE.open(newline="", encoding="utf-8") as f:  # all columns read as text
        for r in csv.DictReader(f):
            t = lambda c: (r[c] or "").strip()
            rows.append({
                "id": r["listing_id"],
                "address": r["address_street"],
                "city": r["city"] + ", " + r["state"],
                "campus": r["university"],
                "price": int(t("sale_price")),
                "year": int(t("sale_date")[:4]) if t("sale_date") else None,
                "dom": (date.fromisoformat(t("contract_date")) - date.fromisoformat(t("list_date"))).days
                       if t("list_date") and t("contract_date") else None,
                "tax": float(t("tax_annual_amount")) if t("tax_annual_amount") else None,
            })
    assert len(rows) == 35_442 and len({r["id"] for r in rows}) == 35_442

    cities = sorted({r["city"] for r in rows})
    campuses = sorted({r["campus"] for r in rows})
    assert len(cities) == 18 and len(campuses) == 11
    ok = [r for r in rows if valid(r["price"])]

    # Q1: median valid price per city
    q1 = [{"city": c, "valid_sales": len([r for r in ok if r["city"] == c]),
           "median_valid_price": med([r["price"] for r in ok if r["city"] == c])} for c in cities]
    q1.sort(key=lambda r: -r["median_valid_price"])

    # Q2: all rows, mean vs median per city
    q2 = []
    for c in cities:
        p = [r["price"] for r in rows if r["city"] == c]
        mn, md = mean(p), med(p)
        q2.append({"city": c, "sales": len(p), "mean": round(mn, 2), "median": md,
                   "gap": (mn - md) / md})
    q2.sort(key=lambda r: -r["gap"])
    top_gap = extremes(q2, "gap")
    causes = {}
    for t in top_gap:
        city_rows = [r for r in rows if r["city"] == t["city"]]
        out = [r for r in city_rows if not valid(r["price"])]
        kept = [r["price"] for r in city_rows if valid(r["price"])]
        causes[t["city"]] = {
            "sales_outside_valid_range": [
                {"listing_id": r["id"], "address": r["address"], "sale_price": r["price"]}
                for r in sorted(out, key=lambda r: -r["price"])],
            "mean_without_them": round(mean(kept), 2),
            "median_without_them": med(kept),
            "gap_without_them": (mean(kept) - med(kept)) / med(kept),
        }

    # Q3: rank by mean price, all rows vs valid prices (rank 1 = highest mean)
    def ranks(subset):
        means = {c: mean([r["price"] for r in subset if r["city"] == c]) for c in cities}
        order = sorted(cities, key=lambda c: -means[c])
        return means, {c: order.index(c) + 1 for c in cities}
    m_all, r_all = ranks(rows)
    m_ok, r_ok = ranks(ok)
    q3 = [{"city": c, "mean_all": round(m_all[c], 2), "rank_all": r_all[c],
           "mean_valid": round(m_ok[c], 2), "rank_valid": r_ok[c],
           "positions_changed": r_all[c] - r_ok[c]}  # positive = moves up with valid prices
          for c in sorted(cities, key=lambda c: r_ok[c])]
    q3_changed = [r for r in q3 if r["positions_changed"] != 0]

    # Q4: % change in median valid price, 2024 -> 2025, per campus area
    q4 = []
    for u in campuses:
        a = [r["price"] for r in ok if r["campus"] == u and r["year"] == 2024]
        b = [r["price"] for r in ok if r["campus"] == u and r["year"] == 2025]
        m24, m25 = med(a), med(b)
        q4.append({"campus_area": u, "sales_2024": len(a), "median_2024": m24,
                   "sales_2025": len(b), "median_2025": m25,
                   "pct_change": (m25 - m24) / m24 * 100})
    q4.sort(key=lambda r: -r["pct_change"])

    # Q5: median days on market per campus area (valid prices, both dates)
    q5 = []
    for u in campuses:
        d = [r["dom"] for r in ok if r["campus"] == u and r["dom"] is not None]
        q5.append({"campus_area": u, "rows": len(d), "median_days_on_market": med(d)})
    q5.sort(key=lambda r: -r["median_days_on_market"])

    # Q6: sum(tax)/sum(price), valid price, tax > 0 and tax < 10% of the price
    q6 = []
    for u in campuses:
        s = [r for r in ok if r["campus"] == u and r["tax"] is not None
             and r["tax"] > 0 and r["tax"] < 0.10 * r["price"]]
        q6.append({"campus_area": u, "rows": len(s),
                   "sum_tax": round(sum(r["tax"] for r in s), 2),
                   "sum_price": sum(r["price"] for r in s),
                   "tax_rate": sum(r["tax"] for r in s) / sum(r["price"] for r in s)})
    q6.sort(key=lambda r: -r["tax_rate"])

    # Cross-check Q1 and Q5 with SQL on the SQLite file
    con = sqlite3.connect(f"file:{SQLITE}?mode=ro", uri=True)
    sql1 = sql_medians(con, "city || ', ' || state", "sale_price",
                       f"sale_price BETWEEN {LOW} AND {HIGH}")
    sql5 = sql_medians(con, "university", "CAST(ROUND(julianday(contract_date) - julianday(list_date)) AS INTEGER)",
                       f"sale_price BETWEEN {LOW} AND {HIGH} AND list_date IS NOT NULL AND contract_date IS NOT NULL")
    con.close()
    check1 = all(sql1[r["city"]] == r["median_valid_price"] for r in q1) and len(sql1) == 18
    check5 = all(sql5[r["campus_area"]] == r["median_days_on_market"] for r in q5) and len(sql5) == 11
    assert check1 and check5, "SQL cross-check failed"

    out = {
        "source": "data/college_town_home_sales.csv",
        "rules": {
            "valid_price": f"sale_price from ${LOW:,} to ${HIGH:,}, inclusive",
            "city": "city + ', ' + state", "campus_area": "university column",
            "days_on_market": "contract_date minus list_date, only on rows with both dates",
            "year": "from sale_date (6 rows have no sale_date and are left out of Q4)",
        },
        "rows": len(rows), "valid_price_rows": len(ok),
        "Q1": {"table": q1, "highest": extremes(q1, "median_valid_price")},
        "Q2": {"table": q2, "largest_gap": top_gap, "cause": causes},
        "Q3": {"table": q3, "cities_that_change_rank": q3_changed},
        "Q4": {"table": q4, "largest_increase": extremes(q4, "pct_change"),
               "decreases": [r for r in q4 if r["pct_change"] < 0]},
        "Q5": {"table": q5, "slowest": extremes(q5, "median_days_on_market"),
               "fastest": extremes(q5, "median_days_on_market", largest=False)},
        "Q6": {"table": q6, "highest": extremes(q6, "tax_rate"),
               "lowest": extremes(q6, "tax_rate", largest=False)},
        "sql_cross_check": {"Q1_matches_sqlite": check1, "Q5_matches_sqlite": check5},
    }
    OUTPUT.write_text(json.dumps(out, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {OUTPUT.relative_to(ROOT)}; SQL cross-check Q1={check1} Q5={check5}")


if __name__ == "__main__":
    main()
