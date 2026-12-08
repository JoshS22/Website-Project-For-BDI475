# College-Town Home Sales

## What this site is for

This site explores home sales near 11 US universities using one dataset of 35,442 completed sales in 18 college towns, collected in March 2026. It includes Q1–Q10, campus-area comparisons, a sortable sales table, and an Explore section with filters, a map and shareable links. It is for anyone curious about college-town housing, such as buyers, sellers and students of housing markets. It does not give advice about any particular home.

## Live site

https://joshs22.github.io/Website-Project-For-BDI475/

## What is in this repository

| Path | What it is |
|---|---|
| `index.html` | The site: charts, tables, comparisons and Explore filters |
| `data/college_town_home_sales.csv` | The dataset, version 1.0: 35,442 rows. The scripts read this file. |
| `data/college_town_home_sales.xlsx`, `.sqlite`, `.duckdb`, `.parquet` | The same data in Excel, SQLite, DuckDB and Parquet formats, with identical values |
| `data/sales_compact.json`, `sales_table.json`, `interactive_sales_rows.json`, `explore_sales.json` | The data files read by the page. Scripts make them from the CSV. |
| `data/site_summary.json`, `city_median_sale_price.json`, `distance_median_sale_price.json`, `university_summary.json` | Earlier summary files retained in the repository. |
| `docs/answer_key.json` | Reference answers for checking Q1–Q6; the page does not load it. |
| `docs/data_description_sheet.md` | What every column means, and five problems in the data |
| `scripts/` | Scripts that build site data, run the Explore section, and check Q7–Q10 against pandas |
| `AGENTS.md` | Project instructions for the AI coding agent |
| `AGENT_LOG.md` | The log of work with the AI coding agent |
| `.github/workflows/pages.yml` | Publishes the repository's files to GitHub Pages each time main is pushed. Nothing is built. |

The dataset files are unchanged. The page reads generated JSON files; the scripts build them from the CSV.

## Data notes

**Price scope.** Price-based summaries use sales from $10,000 to $5,000,000, inclusive. The university tables count every sale but calculate median prices within that scope. Sections that use all rows, such as Q2, are identified in their notes.

The figures use the rows as collected. No rows were deduplicated, filled in or corrected. The only cleaning steps are the ones in the data description sheet.

**Valid price rule.** A valid price is $10,000 to $5,000,000. There are 40 sales under $10,000 and 31 over $5,000,000, leaving 35,371 valid-price rows out of 35,442. Q1, Q4, Q6, the distance chart and Illinois median prices use valid prices; Q2 uses all rows, and Q3 compares all rows with valid prices.

**Rows left out.** Sales outside the valid-price scope are excluded from valid-price medians and the distance bands. The university table's Sales column counts all 35,442 rows.

**Median sale price.** The median of `sale_price` over valid-price sales, in whole dollars. A median of two sales can end in .5, and those round up. The site shows medians, not averages.

**Median days on market.** `contract_date` minus `list_date`, in days, on rows that have both dates: 28,042 of 35,442 (79.1%). A blank date is never counted as zero. This is listing to contract, not `sale_date` minus `list_date`, which also includes the time to close.

**Distance bands.** `miles_to_campus` is grouped into under 1 mile, 1 to 3 miles, 3 to 5 miles, 5 to 10 miles, and 10 miles or more. A band includes its lower distance and excludes its upper one, so a home exactly 3.0 miles away is in "3 to 5 miles". Every row has a distance.

**University.** The `university` column, as assigned in the source from each home's coordinates. Champaign, Urbana and Savoy are in the University of Illinois Urbana-Champaign row.

**The five problems in the data description sheet, and how the site handles them:**

1. **Blank dates.** Days on market is computed only where both dates exist, and the page shows how many rows that is. Blanks are not treated as zero.
2. **Repeated addresses.** Nothing is deduplicated. Each row is kept and keyed by `listing_id`, because 66 rows share an address with another row, and many are different apartments in one building.
3. **Impossible prices.** Sales under $10,000 or over $5,000,000 are left out of valid-price medians and the distance bands. The university Sales column counts all rows.
4. **`home_type`.** Not used. It is not reliable.
5. **Impossible values, such as zero living area, huge lots, 60 bathrooms, or a $1 billion tax bill.** Not used on the site.

**Differences from the data description sheet.** The sheet's table of 14 college towns takes its medians from sales of $1,000 or more. This site uses $10,000. Thirteen of the 14 medians are the same under either rule. Ann Arbor, MI is $571,000 in the sheet and $572,000 on this site.

**Values as reported.** The values come from one source as collected in March 2026. They were not checked against county records.

## Q7 to Q10: the interactive sections

These four sections recompute their charts and their written answers in the browser each time a setting changes. Nothing is stored or typed in as a result.

- **Price scope (Q7, Q8, Q10).** A sale under $10,000 or over $5,000,000 is never counted, even if a visitor types a wider range. Ranges include their end values, so a maximum of $400,000 includes a sale of exactly $400,000. If a typed range goes past the scope, the page says it was cut back.
- **Q7.** Homes with exactly the chosen number of bedrooms. The median price of each city, shown in whole dollars (.5 rounds up). The lowest city is highlighted and named. If two cities show the same median, both are.
- **Q8.** Median days on market (contract date minus list date, only where both dates exist) for sales between the typed minimum and maximum. The shortest city (all ties) is highlighted and named.
- **Q9.** Every sale with a sale date, at any price (no price rule), counted by month for the chosen city and year. Months with no sales are shown as zero. The busiest month (all ties) is named.
- **Q10.** Sales in the chosen campus area with a price of $10,000 to the budget (budget included) and at least the minimum number of bedrooms (that number included). Median `miles_to_campus` and the number of matching sales, with a histogram in 1-mile bins (a bin includes its lower edge) and the median as a dashed line.
- When nothing matches, the section says "No sales match these settings" instead of drawing an empty chart.

To check them against pandas, which reads the CSV directly and not the JSON file the page reads:

```bash
python3 scripts/check_interactive.py > expected.json
node scripts/check_interactive.js expected.json
```

The second command needs Node and Playwright with Chromium. It serves the repository itself while it runs. Delete `expected.json` afterwards.

## Rerunning the scripts

Run these from the repository root to regenerate the data files. The scripts find the files by their own location, so the folder you run them from does not matter.

```bash
python3 scripts/make_sales_compact.py
python3 scripts/make_sales_table.py
python3 scripts/make_interactive_rows.py
python3 scripts/make_explore_data.py
python3 scripts/make_site_summary.py
python3 scripts/make_city_median_prices.py
python3 scripts/make_distance_median_prices.py
python3 scripts/make_university_summary.py
python3 scripts/answer_key.py
```

- `scripts/make_sales_compact.py` produces the compact browser data. `scripts/make_site_data.py` is an alternate generator retained in the repository; use only the former for the current page because both write `data/sales_compact.json` with different schemas.
- `scripts/make_sales_table.py` produces the rows for the comparison and sortable table.
- `scripts/make_interactive_rows.py` and `scripts/make_explore_data.py` produce row-level data for Q7–Q10 and the Explore section.
- `scripts/make_site_summary.py`, `scripts/make_city_median_prices.py`, `scripts/make_distance_median_prices.py` and `scripts/make_university_summary.py` produce the earlier summary files.
- `scripts/answer_key.py` writes `docs/answer_key.json`, a reference for checking Q1–Q6.

The scripts use Python's standard library, except the Q7–Q10 checker, which uses pandas. Running data-generation scripts again on the same CSV gives the same files, and the dataset files are never changed.

## Tools we used

Claude Code, an AI coding agent. It wrote the scripts and the page under the rules in `AGENTS.md`. The figures were checked against the CSV and the SQLite file, and the page was checked in a headless browser at phone and desktop widths.

Copilot was also used to monitor and fix pull requests if needed.

## Citation

College-town home sales dataset, version 1.0 (2026). University of Illinois-Deloitte Foundation Center for Business Emerging Technologies. Data collected March 2026.

## Who did what

I worked alone. Claude Code wrote the code, and I set the rules in `AGENTS.md`, reviewed each change and checked the figures against the data.
