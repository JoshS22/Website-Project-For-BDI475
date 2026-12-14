# Scripts

The scripts that make the data files the site reads, and the checks of Q7 to Q10. If the site reads a file that a script made, both are committed, and the main README says how to rerun them. GitHub Pages publishes the files as they are, so nothing needs building.

## Scripts in this folder

Run any of them from the repository root with `python3 scripts/<name>.py`. All use only Python's standard library, and none changes the dataset files.

| Script | Writes | What it is for |
|---|---|---|
| `make_site_summary.py` | `data/site_summary.json` | Summary cards |
| `make_city_median_prices.py` | `data/city_median_sale_price.json` | Median price by city chart |
| `make_distance_median_prices.py` | `data/distance_median_sale_price.json` | Median price by distance band |
| `make_university_summary.py` | `data/university_summary.json` | University table |
| `make_site_data.py` | `data/sales_columns.json` | All 35,442 rows, only the columns the browser needs. City+state and campus area are stored as indexes into `lookups`; a blank is `null`, never 0. |
| `answer_key.py` | `docs/answer_key.json` | Q1–Q6 answers computed from the CSV. Q1 and Q5 are cross-checked with SQL on the SQLite file, and the script stops if they differ. |
| `make_interactive_rows.py` | `data/interactive_sales_rows.json` | One compact row per sale for Q7 to Q10 |
| `make_sales_compact.py` | `data/sales_compact.json` | The rows and columns Q1 to Q6, the summary and the Illinois tables use |
| `make_sales_table.py` | `data/sales_table.json` | Sales from $10,000 to $5,000,000 for the comparison and the sortable table, and the counts in Data and methods |

## Checks (write nothing to the repository)

| Script | What it does |
|---|---|
| `check_rubric.py` | Writes expected results to stdout, computed with pandas from the CSV: three random settings each for Q7 to Q10 (`--seed N` repeats a run), five Explore filter combinations, the Any/Yes/No/Unknown counts and one comparison. |
| `check_rubric.js` | Reads that output and drives the page in headless Chromium: Q1 to Q6 against `docs/answer_key.json` (and unchanged after changing any filter), Q7 to Q10 against pandas, ties, chart titles and axis titles, Explore, map, slider, URL restore, comparison, sortable table, 375 px layout, dark mode, loading and no-match messages, page title. Prints PASS or FAIL for each check. Set `RUBRIC_LIBS` to use local copies of Chart.js, the datalabels plugin and Leaflet when the CDNs cannot be reached. |
| `check_interactive.py`, `check_interactive.js` | The earlier check of Q7 to Q10 with fixed settings. |

```bash
python3 scripts/check_rubric.py > rubric_expected.json
node scripts/check_rubric.js rubric_expected.json
```

Site-wide rules: valid price is $10,000 to $5,000,000 inclusive; city is `city, state`; campus area is the `university` column; days on market is `contract_date − list_date` on valid-price rows with both dates; year comes from `sale_date`; ties are all reported. Q2's gap is (mean − median) ÷ median, Q3 ranks by mean, and Q6 is total tax ÷ total price using valid sales with a tax above $0 and below 10% of the price.
