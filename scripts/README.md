# Scripts

Scripts that make data files for the site go here. An example is a script that writes a small JSON summary from `data/college_town_home_sales.csv`, so the site doesn't have to load the full 8.7 MB file.

If the site reads a file that a script made, commit both the script and the file it makes. Say in the main README how to run the script, so anyone can rerun it and get the same file.

Unless you switch to a framework that needs a build step (and update `.github/workflows/pages.yml` to match), the site must work as committed: GitHub Pages publishes the files as they are.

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

Site-wide rules used by the new scripts: valid price is $10,000 to $5,000,000 inclusive; city is `city, state`; campus area is the `university` column; days on market is `contract_date − list_date` on rows with both dates; year comes from `sale_date`; ties are all reported.
