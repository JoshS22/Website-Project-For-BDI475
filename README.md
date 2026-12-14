# College-Town Home Sales

## What this site is for

This site shows what homes sold for near 11 US universities. It uses one dataset of 35,442 completed home sales in 18 college towns, collected in March 2026. It answers these questions: how median sale prices compare across the towns, how the median changes with distance from campus, how the University of Illinois area (Champaign, Urbana and Savoy) compares with the other 10 campus areas, and, in four interactive sections (Q7 to Q10), which city is cheapest for a given number of bedrooms, which is fastest to sell in a price range, which month is busiest, and how far from campus homes within a budget are. It is for anyone curious about college-town housing, such as buyers, sellers and students of housing markets. It does not give advice about any particular home.

## Live site

https://joshs22.github.io/Website-Project-For-BDI475/

## What is in this repository

| Path | What it is |
|---|---|
| `index.html` | The site: one page that loads `data/sales_compact.json` once and computes every number and chart (Chart.js) in the browser |
| `data/college_town_home_sales.csv` | The dataset, version 1.0: 35,442 rows. The scripts read this file. |
| `data/college_town_home_sales.xlsx`, `.sqlite`, `.duckdb`, `.parquet` | The same data in Excel, SQLite, DuckDB and Parquet formats, with identical values |
| `data/sales_compact.json` | Every row, only the columns Q1 to Q6 need. Made from the CSV by `scripts/make_sales_compact.py`. |
| `data/sales_columns.json` | Every row, only the columns the Explore section needs (coordinates, bedrooms, living area, garage, basement, fireplace, dates, price), as column arrays. Made by `scripts/make_site_data.py`. |
| `data/interactive_sales_rows.json` | One compact row per sale, so Q7 to Q10 can recompute in the browser. Made by `scripts/make_interactive_rows.py`. |
| `data/sales_table.json` | The sales behind the comparison and the sortable table. Made by `scripts/make_sales_table.py`. |
| `data/site_summary.json`, `city_median_sale_price.json`, `distance_median_sale_price.json`, `university_summary.json` | Earlier summary files. The page no longer reads them. |
| `docs/data_description_sheet.md` | What every column means, and five problems in the data |
| `scripts/` | The scripts that make the JSON files, and a check of Q7 to Q10 against pandas (`check_interactive.py` and `check_interactive.js`) |
| `favicon.svg`, `apple-touch-icon.png` | The browser-tab icon (it switches colors in dark mode) and the iPhone home-screen icon |
| `AGENTS.md` | Project instructions for the AI coding agent |
| `AGENT_LOG.md` | The log of work with the AI coding agent |
| `.github/workflows/pages.yml` | Publishes the repository's files to GitHub Pages each time main is pushed. Nothing is built. |

Nothing in the five dataset files has been changed. The site uses only the CSV, through the JSON files made from it.

## Data notes

**Two price rules.** The comparison, the sortable sales table and the Data and methods section use sales from $10,000 to $5,000,000, inclusive. The summary cards, the city chart, the distance chart and the university tables were built earlier and apply only the $10,000 minimum, as described below. They have not been changed to the new rule.

The figures use the rows as collected. No rows were deduplicated, filled in or corrected. The only cleaning steps are the ones in the data description sheet.

**Valid price rule (current page).** The page counts a sale as valid when its price is $10,000 to $5,000,000. 40 sales are under $10,000 and 31 are over $5,000,000, so 35,371 of 35,442 rows are valid. Q1, Q4 and Q6, the distance chart and the Illinois median prices use valid prices; Q2 and Q3 also show all rows. The older notes below describe the earlier $10,000-only rule.

**Rows left out.** The dataset has 35,442 rows. The 40 sales under $10,000 are left out of every median sale price and every distance band. They are still counted in the university table's Sales column, which counts every row (35,442 in total). The summary card counts the 35,402 sales of $10,000 or more.

**Median sale price.** The median of `sale_price` over sales of $10,000 or more, in whole dollars. A median of two sales can end in .5, and those round up. The site shows medians, not averages.

**Median days on market.** `contract_date` minus `list_date`, in days, on the rows that have both dates: 28,042 of 35,442 (79.1%). A blank date is never counted as zero. The median is used, not the mean. This is listing to contract, the way listing sites count it. It is not `sale_date` minus `list_date`, which also includes the time to close.

**Distance bands.** `miles_to_campus` is grouped into under 1 mile, 1 to 3 miles, 3 to 5 miles, 5 to 10 miles, and 10 miles or more. A band includes its lower distance and excludes its upper one, so a home exactly 3.0 miles away is in "3 to 5 miles". Every row has a distance.

**University.** The `university` column, as assigned in the source from each home's coordinates. Champaign, Urbana and Savoy are in the University of Illinois Urbana-Champaign row.

**The five problems in the data description sheet, and how the site handles them:**

1. **Blank dates.** Days on market is computed only where both dates exist, and the page shows how many rows that is. Blanks are not treated as zero.
2. **Repeated addresses.** Nothing is deduplicated. Each row is kept and keyed by `listing_id`, because 66 rows share an address with another row, and many are different apartments in one building.
3. **Impossible prices.** Sales under $10,000 are left out of the median prices and the distance bands. Sales of any price are counted in the Sales column.
4. **`home_type`.** Not used. It is not reliable.
5. **Impossible values, such as zero living area, huge lots, 60 bathrooms, or a $1 billion tax bill.** Not used on the site.

**Differences from the data description sheet.** The sheet's table of 14 college towns takes its medians from sales of $1,000 or more. This site uses $10,000. Thirteen of the 14 medians are the same under either rule. Ann Arbor, MI is $571,000 in the sheet and $572,000 on this site.

**Values as reported.** The values come from one source as collected in March 2026. They were not checked against county records.

## Insights

The Insights section (after the Illinois tables, `#insights` in the nav) has two written answers.

- **P1, Data quality.** Shows what the $10,000 to $5,000,000 rule changes: the overall median and mean before and after, each city's mean before and after with its rank by mean, and a chart of the change in each city's mean. The page computes every number in the browser from `data/sales_compact.json`, so no new script or data file was needed. A change is the whole-dollar mean with valid prices minus the whole-dollar mean with all rows, so the table adds up as shown. Ranked by mean, three cities change place (Athens, GA from #9 to #11, Madison, WI from #10 to #9, State College, PA from #11 to #10). Ranked by median, which is what Q3 uses, no city changes. The all-rows means are the same numbers Q2 shows.
- **P2, Working with a coding agent.** Written in the first person from the project's own record (AGENTS.md, AGENT_LOG.md and the data description sheet). The only numbers in it are computed from the data.

## Q7 to Q10: the interactive sections

These four sections recompute their charts and their written answers in the browser each time a setting changes. Nothing is stored or typed in as a result.

- **Price scope (Q7, Q8, Q10).** A sale under $10,000 or over $5,000,000 is never counted, even if a visitor types a wider range. Ranges include their end values, so a maximum of $400,000 includes a sale of exactly $400,000. If a typed range goes past the scope, the page says it was cut back.
- **Q7.** Homes with exactly the chosen number of bedrooms. The median price of each city, shown in whole dollars (.5 rounds up). The lowest city is highlighted and named. If two cities show the same median, both are.
- **Q8.** Median days on market (contract date minus list date, only where both dates exist) for sales between the typed minimum and maximum. The shortest city (all ties) is highlighted and named.
- **Q9.** Every sale with a sale date, at any price (no price rule), counted by month for the chosen city and year. Months with no sales are shown as zero. The busiest month (all ties) is named.
- **Q10.** Sales in the chosen campus area with a price of $10,000 to the budget (budget included) and at least the minimum number of bedrooms (that number included). Median `miles_to_campus` and the number of matching sales, with a histogram in 1-mile bins (a bin includes its lower edge) and the median as a dashed line.
- When nothing matches, the section shows a "No sales match these settings" box with a hint instead of drawing an empty chart.

To check them against pandas, which reads the CSV directly and not the JSON file the page reads:

```bash
python3 scripts/check_interactive.py > expected.json
node scripts/check_interactive.js expected.json
```

The second command needs Node and Playwright with Chromium. It serves the repository itself while it runs. Delete `expected.json` afterwards.

## Explore the data: filters, map and shareable links

The Explore section has its own filters, and they never change Q1 to Q6. It reads `data/sales_columns.json` (made by `scripts/make_site_data.py`) and Leaflet 1.9.4 from a CDN. Map tiles are the free standard OpenStreetMap tiles (no key needed; © OpenStreetMap contributors). Dark mode darkens the same tiles with a CSS filter.

- **Scope.** Only sales from $10,000 to $5,000,000, inclusive. A minimum or maximum price outside that range is cut back, and the page says so.
- **Filters.** Campus area or city, year sold (from `sale_date`), bedrooms (1 to 5, or 6 or more), a price range, a living-area range, and garage, basement and fireplace (Any, Yes, No, Unknown). A blank in the data is Unknown, never No, so choosing Yes or No leaves out the unknown homes.
- **Living area.** A two-handle slider and two number boxes that stay in step both ways. The slider runs from 0 to the 99th percentile of living areas rounded up to the next 500 (computed in the browser); the right end means "no upper limit", and a larger number can be typed. Homes with a blank or 0 living area are left out only when the range is narrowed.
- **Key numbers.** Median sale price, number of sales and median days on market (contract date minus list date, only where both dates exist). Medians are the average of the two middle values.
- **Map.** One marker per campus area at the median latitude and longitude of all its sales. Clicking a marker (or pressing Enter on it) filters the key numbers and chart to that area; "Clear map selection" resets it.
- **Sale dots.** One small dot per sale at its own latitude and longitude, drawn on one canvas layer in the muted color, so dense cities look dense. The dots follow every filter, and the "Show a dot for every sale" box under the map turns them off. At the first, whole-country view the dots of a campus area sit under its marker, so zoom in or pick a city to see them.
- **Chart.** Median sale price by city for the matching sales.
- **Links.** Every filter, the map selection and the Q7 to Q10 settings are saved in the address (for example `?year=2025&beds=3&map=University+of+Michigan&q7beds=4`). Only settings that differ from the defaults are written. "Copy link" copies the address, and opening it restores the same view.

## Design: type and color

- **Fonts.** Headings use Fraunces (700 for the page title, 600 for section titles) and everything else uses Inter (400 for body text and captions, 500 for form labels, 600 for answers). Both are free Google Fonts loaded with one `<link>` tag. If they cannot load, the page falls back to Georgia and the system sans-serif font. Sizes: page title 2 to 2.75 rem, section titles 1.625 rem, sub-headings 1.1875 rem, body 1 rem, captions 0.8125 rem.
- **Palette.** Seven colors, each with a light and a dark version, defined once as CSS variables at the top of `index.html`: `--accent`, `--muted`, `--text`, `--text-secondary`, `--bg`, `--surface` and `--border`. Two helpers are made from them (`--on-accent` and `--gridline`). The charts, map markers, slider, buttons and inputs all read these variables, so changing a color there changes it everywhere.
- **What uses the accent.** Only the answer cities and campus areas: Q1 (highest city), Q5 (slowest and fastest areas), Q6 (highest and lowest areas), Q7 (lowest city) and Q8 (shortest city). Every other bar, column, line, map marker and slider fill uses the muted color. The Q9 busiest month is named in bold and by the bold count above its column, not colored.

## Design: layout and controls

- **Spacing.** One scale of seven steps (4, 8, 12, 16, 24, 32 and 48 px) is defined as `--space-1` to `--space-7` at the top of `index.html`. Every margin, padding and gap in the page stylesheet uses it.
- **Cards.** Every section (Q1 to Q10, the summary, Explore, Compare, the sales table and Data and methods) is a card with the same inner order: title (with its Q tag), a short note, any controls, the answer sentence, then the chart or table in a lighter panel.
- **Sticky header.** The site name, one link for each section (Q1 to Q10, Explore, Compare, Sales, Methods) and the light/dark toggle stay at the top of the screen while you scroll. On a narrow screen the links scroll sideways.
- **Controls.** Every select, number box, button, slider, checkbox and radio (and the Any / Yes / No / Unknown choices) shares one set of colors and corner radius, gets a hover state, and shows a thick outline when reached with the Tab key.

## Design: chart finish and finishing touches

- **Titles and axes.** Every chart has a title above it and a title on each axis (the compare chart has a legend naming its two bars, and a title on each panel). Long campus names are shortened on axes and in the compare table (for example "UNC Chapel Hill", "UW-Madison", "Illinois"); the full name is in the tooltip and in the menus.
- **Tooltips.** One style everywhere: the page's font, `--bg` for the background, `--text` for the title, `--text-secondary` for the body and `--border` for the outline, in both themes. The canvas charts configure it through Chart.js; Q7 to Q10 and the compare chart use a small HTML tooltip (`data-tip`) in place of the browser's `title` tooltips.
- **Small screens.** Checked at 375, 768 and 1440 px. Value labels have their own room at the end of the bars. On a narrow screen Q7 and Q8 put each city's name above its bar, Q9 uses one-letter month names, and Q3's right-hand column shows only the rank unless a city moved.
- **Messages.** One loading box (spinner), one error box (with a Reload button), one "No sales match" box, and a message for browsers with JavaScript turned off.
- **Wording.** Sentence case for headings and labels; "Minimum" and "Maximum" for every range; "k" for thousands on axes; units written out ("days", "miles").
- **Icon.** `favicon.svg` (an SVG that switches colors in dark mode) and `apple-touch-icon.png`.

## Rerunning the scripts

The site reads several JSON files made from the CSV. To remake them, run these from the repository root. The scripts find the files by their own location, so the folder you run them from does not matter.

```bash
python3 scripts/make_sales_compact.py
python3 scripts/make_site_summary.py
python3 scripts/make_city_median_prices.py
python3 scripts/make_university_summary.py
python3 scripts/make_distance_median_prices.py
python3 scripts/make_interactive_rows.py
python3 scripts/make_sales_table.py
python3 scripts/make_site_data.py
python3 scripts/answer_key.py
```

- `scripts/make_site_summary.py` writes `data/site_summary.json`: the summary cards at the top of the page.
- `scripts/make_city_median_prices.py` writes `data/city_median_sale_price.json`: the median sale price by city chart.
- `scripts/make_distance_median_prices.py` writes `data/distance_median_sale_price.json`: the median sale price by distance to campus.
- `scripts/make_sales_compact.py` writes `data/sales_compact.json`: the rows and columns Q1 to Q6 use.
- `scripts/make_interactive_rows.py` writes `data/interactive_sales_rows.json`: the row-level values behind Q7 to Q10.
- `scripts/make_sales_table.py` writes `data/sales_table.json`: one row per sale from $10,000 to $5,000,000, inclusive, with the columns the comparison and the sortable sales table use.
- `scripts/make_university_summary.py` writes `data/university_summary.json`: the table of 11 universities and the Champaign, Urbana and Savoy table.
- `scripts/make_site_data.py` writes `data/sales_columns.json`: all 35,442 rows, 18 columns, as column arrays. The Explore section reads it.
- `scripts/answer_key.py` writes `docs/answer_key.json`: the answers to Q1–Q6 (not read by the site; it is the reference for checking the site).

All of them use only Python's standard library. Running them again on the same CSV gives the same files, and the dataset files are never changed.

## Tools we used

Claude Code, an AI coding agent. It wrote the scripts and the page under the rules in `AGENTS.md`. The figures were checked against the CSV and the SQLite file, and the page was checked in a headless browser at 375, 768 and 1440 px wide, in light and dark.

Copilot was also used to monitor and fix pull requests if needed.

## Citation

College-town home sales dataset, version 1.0 (2026). University of Illinois-Deloitte Foundation Center for Business Emerging Technologies. Data collected March 2026.

## Who did what

I worked alone. Claude Code wrote the code, and I set the rules in `AGENTS.md`, reviewed each change and checked the figures against the data.
