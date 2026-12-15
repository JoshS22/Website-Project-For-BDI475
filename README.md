# College-Town Home Sales

A one-page data website about what homes sold for near 11 US universities. It uses one dataset of 35,442 completed home sales in 18 college towns, collected in March 2026. Every number and chart on the page is computed from that dataset in the visitor's browser. Nothing is typed in by hand.

## Live site

https://joshs22.github.io/Website-Project-For-BDI475/

GitHub Pages publishes the repository's files as they are each time `main` is pushed (`.github/workflows/pages.yml`). Nothing is built.

## What the site answers

**Q1 to Q6 always use the full dataset. No filter on the page changes them.** Their answers are checked against `docs/answer_key.json`.

| | Question | Answer on the page |
|---|---|---|
| Q1 | Which city has the highest median sale price? | Davis, CA, $889,000 (valid prices) |
| Q2 | How far apart are each city's mean and median? | The gap is (mean − median) ÷ median, on all rows. Largest: Athens, GA, 32.8% |
| Q3 | Do cities change rank once impossible prices are removed? | Ranked by mean, 3 of 18 do: Athens, GA (#9 to #11), Madison, WI (#10 to #9), State College, PA (#11 to #10) |
| Q4 | How did the median price change from 2024 to 2025 in each campus area? | Up in 9 areas, down in 2. Largest rise: Illinois, 7.6% |
| Q5 | Which campus area takes longest to go under contract? | Georgia, 27 days. The fastest four are tied at 7 days |
| Q6 | How much property tax is that, as a share of the sale price? | Illinois is highest at 1.9%, Purdue lowest at 0.6% |
| Q7 | Where is the median price lowest for a given number of bedrooms? | Interactive: choose the bedrooms |
| Q8 | Which city's homes go under contract fastest? | Interactive: choose a price range |
| Q9 | Which month is busiest? | Interactive: choose a city and a year |
| Q10 | How far from campus are homes you could afford? | Interactive: choose a campus area, a budget and a minimum number of bedrooms |

The figures in the last column are what the page shows today. The page works them out again each time it loads, and the answers to Q7 to Q10 each time a setting changes.

Ties are always reported: every tied city, area or month is highlighted and named (Q5's four fastest areas, for example).

Beyond Q1 to Q10 the page has:

- **Summary, distance and Illinois sections.** Summary cards, median price by distance to campus (five bands), and a table of all 11 universities with the University of Illinois row highlighted (Champaign, Urbana and Savoy).
- **Insights.** Two written answers. *P1, Data quality* shows what the price rule changes: the overall median and mean before and after, each city's mean and its rank by mean before and after, and a chart of the change in each city's mean. *P2, Working with a coding agent* is written in the first person from this project's own record (`AGENTS.md`, `AGENT_LOG.md` and the data description sheet).
- **Explore the data.** Filters, a map and a chart that never change Q1 to Q6 (details below).
- **Compare two places side by side.** Any two campus areas or cities, measure by measure, in a table and a chart.
- **Browse individual sales.** A table of the sales from $10,000 to $5,000,000 that sorts on any column (a click sorts up, a second click down, and an icon shows the direction), with filters and paging.
- **Data and methods.** The rules below, with the counts filled in from the data.
- Light and dark mode (the toggle remembers the choice and starts from the device setting), a loading message while the data loads, a "No sales match" message when a setting matches nothing, and a layout that fits a 375 px phone without sideways scrolling.

## Data rules

These apply everywhere unless a section says otherwise. They follow `docs/data_description_sheet.md`.

- **Valid price: $10,000 to $5,000,000, inclusive.** 40 sales are under $10,000 (the lowest is $0) and 31 are over $5,000,000 (the highest is $81,510,000), so 35,371 of 35,442 rows are valid. This replaces the earlier "$10,000 or more" rule, so every median, band and table now uses the upper limit too. It is a scope rule, not a claim that each left-out price is wrong. A visitor cannot widen it: a typed range beyond it is cut back, and the page says so. The exceptions are on purpose: Q2, the "all rows" side of Q3 and Q9 are about all rows, and the Sales column of the university tables counts every sale.
- **Days on market = `contract_date` − `list_date`, in days, only on rows with both dates.** On valid prices that is 28,028 rows (28,042 on all rows). It is not `sale_date` − `list_date`, which adds the time to close. A blank date is never counted as zero. Medians are used, not means.
- **Blanks.** A blank is never zero and never "No". For garage, basement and fireplace a blank is *Unknown*, so choosing Yes or No leaves out the homes where it is unknown. A home with a living area that is blank or 0 is left out only when the living-area range is narrowed.
- **The tax rule (Q6).** For each campus area, total `tax_annual_amount` ÷ total `sale_price`, using only valid-price rows with a tax above $0 and below 10% of the sale price (34,683 rows), because a few tax amounts are obvious errors (one is $1,000,000,000).
- **No address deduplication.** `listing_id` is the key. 66 rows share a street address with another row, at 16 addresses, and most are different apartments in one building (60 are in State College). Deduplicating by address would delete real homes.
- **City** is `city, state` (18 values). **Campus area** is the `university` column (11 values). **Year and month** come from `sale_date`. 6 rows have no sale date and are left out of Q4 and Q9.
- **Medians** are the average of the two middle values (the same as pandas). Prices show as whole dollars, with halves rounding up. Other figures show one decimal.
- **`home_type` is not used**, because it is unreliable (it calls the State College condo units single family). Impossible values such as a living area of 0, lot sizes of thousands of acres, 60 bathrooms or a $1 billion tax bill are not used in any figure.
- **ZIP code, county FIPS code and parcel number are read as text**, so leading zeros survive.
- **Values are as reported.** They come from one source in March 2026 and were not checked against county records. The data description sheet's table of towns uses sales of $1,000 or more, so Ann Arbor, MI is $571,000 there and $572,000 on this site (the other 13 towns are the same under either rule).

## Q7 to Q10 and Explore

**Q7 to Q10.** Each recomputes its answer sentence and chart whenever a setting changes. Ranges include their end values (a maximum of $400,000 includes a sale of exactly $400,000).

- Q7: homes with exactly the chosen number of bedrooms, the median price in each city, lowest city (and any tie) highlighted.
- Q8: median days on market in each city for sales in a price range, shortest city (and any tie) highlighted.
- Q9: sales counted by month for one city and year, at any price. Months with no sales show as zero.
- Q10: sales in a campus area priced up to a budget with at least a minimum number of bedrooms. Shows the median `miles_to_campus` and a histogram in 1-mile bins.

**Explore.** Filters for campus area or city, year sold, bedrooms, price, living area and garage, basement and fireplace (Any / Yes / No / Unknown). Three key numbers follow them: median sale price, number of sales and median days on market. The living-area two-handle slider and its two number boxes stay in step both ways. A Leaflet map has one marker per campus area (at the median latitude and longitude of its sales) and one small dot per sale. Clicking a marker filters the numbers and the chart to that area, and the map zooms to the selection. Every filter, the map selection and the Q7 to Q10 settings are saved in the page address, so a copied link (or the **Copy link** button) restores the same view. A value in a link that does not exist in the data is ignored.

## How it was built

- **Claude Code** (an AI coding agent) wrote the page and the scripts, under the rules in `AGENTS.md`. Each session was run from a prompt, and every prompt is recorded in `AGENT_LOG.md` with what was produced and what was checked or fixed.
- **GitHub Copilot** fixed one pull request problem: its [pull request #3](https://github.com/JoshS22/Website-Project-For-BDI475/pull/3) named each uploaded Pages artifact per workflow attempt, which fixed a duplicate-artifact error when a publish was retried. It is also available to monitor and fix pull requests.
- **Plain HTML, CSS and JavaScript** in one file, `index.html`. No build step and no server.
- **Chart.js** 4.4.7 with the **chartjs-plugin-datalabels** 2.2.0 plugin, from the jsDelivr CDN. Q7 to Q10 draw their bars and columns with plain HTML and CSS.
- **Leaflet** 1.9.4, from the unpkg CDN, with free OpenStreetMap map tiles (© OpenStreetMap contributors). Dark mode darkens the tiles with a CSS filter.
- **Google Fonts:** Fraunces for headings and Inter for everything else. If they cannot load, the page falls back to Georgia and the system sans-serif font.
- **Design.** One palette of seven colors with a light and a dark version, one spacing scale, one style for every control, and a title and axis titles on every chart. The accent color marks only the answer cities and areas.

## What is in this repository

| Path | What it is |
|---|---|
| `index.html` | The site: one page that loads the JSON files below and computes every number and chart in the browser |
| `data/college_town_home_sales.csv` | The dataset, version 1.0: 35,442 rows. The scripts read this file. |
| `data/college_town_home_sales.xlsx`, `.sqlite`, `.duckdb`, `.parquet` | The same data in Excel, SQLite, DuckDB and Parquet formats, with identical values |
| `data/sales_compact.json` | Every row, only the columns Q1 to Q6, the summary and the Illinois tables need. Made by `scripts/make_sales_compact.py`. |
| `data/interactive_sales_rows.json` | One compact row per sale for Q7 to Q10. Made by `scripts/make_interactive_rows.py`. |
| `data/sales_columns.json` | Every row, the columns Explore needs, as column arrays. Made by `scripts/make_site_data.py`. |
| `data/sales_table.json` | The sales from $10,000 to $5,000,000 for the comparison and the sortable table, plus the counts in Data and methods. Made by `scripts/make_sales_table.py`. |
| `data/site_summary.json`, `city_median_sale_price.json`, `distance_median_sale_price.json`, `university_summary.json` | Earlier summary files. The page no longer reads them. |
| `docs/data_description_sheet.md` | What every column means, and five problems in the data |
| `docs/answer_key.json` | The answers to Q1 to Q6, made from the CSV by `scripts/answer_key.py`. The page does not read it. It is the reference the page is checked against. |
| `scripts/` | The scripts that make the JSON files and the checks (see below) |
| `favicon.svg`, `apple-touch-icon.png` | The browser-tab icon and the iPhone home-screen icon |
| `AGENTS.md`, `AGENT_LOG.md` | The rules for the coding agent, and the log of every session with its exact prompts |
| `.github/workflows/pages.yml` | Publishes the repository's files to GitHub Pages |

The five dataset files (`data/college_town_home_sales.*`) have never been edited.

## Rerunning the scripts

Run these from the repository root. They use only Python's standard library, find their files by their own location, never change the dataset files, and give the same output each time.

```bash
python3 scripts/make_sales_compact.py
python3 scripts/make_interactive_rows.py
python3 scripts/make_site_data.py
python3 scripts/make_sales_table.py
python3 scripts/answer_key.py
python3 scripts/make_site_summary.py
python3 scripts/make_city_median_prices.py
python3 scripts/make_distance_median_prices.py
python3 scripts/make_university_summary.py
```

`scripts/answer_key.py` also cross-checks Q1 and Q5 with SQL on the SQLite file and stops if they differ. Each script's output is listed in `scripts/README.md`.

**Checking the site.** These need pandas, Node and Playwright with Chromium. They serve the repository themselves, so nothing else has to be started.

```bash
python3 scripts/check_rubric.py > rubric_expected.json
node scripts/check_rubric.js rubric_expected.json
```

`check_rubric.js` compares Q1 to Q6 with `docs/answer_key.json` (before and after changing every filter), checks three random settings of each of Q7 to Q10 against pandas (the seed is printed; add `--seed N` to `check_rubric.py` to repeat a run), and tests the Explore filters, map, slider, URL restore, comparison, sortable table, 375 px layout, dark mode, loading and no-match messages and page title. If the chart and map CDNs cannot be reached, set `RUBRIC_LIBS` to a folder whose `node_modules` holds `chart.js`, `chartjs-plugin-datalabels` and `leaflet`. The older `check_interactive.py` and `check_interactive.js` do the same check of Q7 to Q10 with fixed settings. Delete `rubric_expected.json` afterwards.

## Citation

College-town home sales dataset, version 1.0 (2026). University of Illinois-Deloitte Foundation Center for Business Emerging Technologies. Data collected March 2026.
