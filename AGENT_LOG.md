# Agent log

A dated entry for each time I worked with the AI coding agent, newest at the bottom. Each entry records what I asked, what the agent produced, and what was checked or fixed.

## 2026-11-19: Median sale price by city chart

- **Asked:** The exact prompt was not saved. It was typed in the first session, before this log was kept, and it is not reconstructed here. What it asked for is recorded in the description of the first pull request: a script that computes each city's median sale price (sales of $10,000 or more) and a horizontal bar chart on the page.
- **Agent produced:** `scripts/make_city_median_prices.py`, which writes `data/city_median_sale_price.json`, and the first bar chart on the page: one bar per city, sorted by median, with a rule line saying sales under $10,000 are left out.
- **Checked or changed:** The first version wrote each median without rounding, so Pittsboro, NC showed **$876,985.5**. A median of two sales can end in .5, and a dollar figure cannot. It was fixed by rounding half up to whole dollars (commit `5851cbc`), so the JSON now shows `876986`. In the final check, all 18 city medians were recomputed from the CSV and from the SQLite file, and they matched.

## 2026-11-19: University of Illinois area section

- **Asked:** "Read AGENTS.md and docs/data_description_sheet.md again. Add a section about the University of Illinois area (Champaign, Urbana, Savoy). Using a script in scripts/ that writes a new JSON file in data/, compute for each university: number of sales, median sale price (sales of $10,000 or more), and median days on market, calculated as contract_date minus list_date only on rows that have both dates. Never treat a blank date as zero, and use the median, not the mean. Show this as a table or bar chart, highlight the University of Illinois row, and add a note saying how many rows had both dates. Tell me how to check it."
- **Agent produced:** `scripts/make_university_summary.py`, which writes `data/university_summary.json`. A table of all 11 universities with the Illinois row highlighted, a note giving the count of rows with both dates, and a table of Champaign, Urbana and Savoy. The page's rule line now says the $10,000 rule applies to median prices, since the sales count includes every sale.
- **Checked or changed:** Ran the script twice and got the same file. The 11 sales counts add up to all 35,442 rows, and the both-dates count (28,042) and same-day count (384) match the data description sheet. The Illinois figures were recomputed from the SQLite file and matched.

## 2026-11-19: Median sale price by distance to campus

- **Asked:** "Add a chart of median sale price by distance to campus, using miles_to_campus in these bands: under 1 mile, 1–3 miles, 3–5 miles, 5–10 miles, and 10+ miles. Use sales of $10,000 or more, show the number of sales in each band, and state the rule on the page. Compute everything in a script in scripts/ that saves a new JSON file in data/. Keep the same page style, and make sure it looks right on a phone."
- **Agent produced:** `scripts/make_distance_median_prices.py`, which writes `data/distance_median_sale_price.json`. A bar chart in the page's existing style with the median price and sales count for each band, and a rule line. Bands include their lower edge (a home at exactly 3.0 miles is in "3 to 5 miles"). The README's rerun list includes the new script.
- **Checked or changed:** Ran the script twice and got the same file. The five band counts (1,491, 12,888, 11,217, 9,561 and 245) add up to the 35,402 sales of $10,000 or more, and the medians matched a separate check. In a headless browser at phone and desktop widths the page had no horizontal scroll and no console errors. The agent's first phone render had the axis labels crowding together ("$400k$600k"), so I changed the axis to $0, $300k and $600k.

## 2026-11-19: Final check, README and log

- **Asked:** "Read AGENTS.md and docs/data_description_sheet.md again do a final check: rerun every script and confirm every number on the page matches the JSON files and the data. List any mismatch and fix it. Make sure all paths are relative and file name case matches exactly. Fill in the README sections from the template, describing the site and the data rules used. Then add dated entries to AGENT_LOG.md for each task in this session, using the outline in that file, including the exact prompts I gave you and one thing that needed fixing (the $876,985.5 median that wasn't rounded)."
- **Agent produced:** Reran all four scripts. Each JSON file came out byte-identical to the committed file. Recomputed every figure on the page from the CSV and from the SQLite file, with no mismatches between the two sources. Rendered the page at desktop and phone widths: no console errors, no failed requests, no horizontal scroll. Filled in the README from its template, with the rules used and the five data problems. Added the entries in this log.
- **Checked or changed:** Mismatches found and fixed:
  - The README said the site reads two JSON files. It reads four.
  - The README said the site reads the CSV. It reads JSON files made from the CSV.
  - The README said "Claud Code" and the placeholder text was still there. Fixed.
  - `scripts/README.md` said the CSV is 9 MB. It is 8.7 MB. Fixed.
  - Checked, not changed: the data description sheet's city table uses sales of $1,000 or more, and the page uses $10,000. Ann Arbor is $571,000 in the sheet and $572,000 on the page. The README now says so.
  - Paths are all relative, and every file name matches its case. The live site could not be reached from the agent's sandbox, so the live URL in the README has not been confirmed in a browser.

## 2026-12-08: Interactive sections Q7 to Q10

- **Asked:** The prompt below, in full. (It says "This plan is approved": the plan was described and approved earlier in the session, and that earlier message is not part of this record.)

> Read AGENTS.md again. This plan is approved.
>
> Add sections Q7–Q10. Their charts AND written answers must recompute from the data every time a setting changes. Nothing hard-coded. Ranges include their end values. In Q7, Q8 and Q10 the price scope always applies: never count a sale under $10,000 or over $5,000,000, even if a visitor types a wider range.
>
> - Q7: a bedroom selector (exactly that many beds). Bar chart of every city's median valid price, with each city's number of sales in the labels and tooltip. The lowest city (all ties) in the accent color and named in the text.
> - Q8: number inputs for minimum and maximum price (any amount can be typed). Bar chart of every city's median days on market with the number of sales used. The shortest city (all ties) highlighted and named.
> - Q9: selectors for city and year. Use ALL rows with a sale_date (no price rule). Column chart of sales in each month January–December, showing months with zero sales too. Name the busiest month (all ties).
> - Q10: selectors for campus area, a number input for maximum budget, and a number input for minimum bedrooms (beds >= value). Show the median miles_to_campus and the number of matching sales, with a histogram of miles_to_campus and the median drawn as a vertical line.
> If nothing matches, show a friendly "No sales match these settings" message instead of an empty chart.
>
> Test and show me the results: Q8 with max $400,000 includes a sale of exactly $400,000; Q8 with max $99,000,000 still excludes sales over $5,000,000; Q9 for Champaign, IL in 2025; and two settings for each of Q7–Q10 checked against pandas. Log this prompt and open a PR titled "Add interactive Q7–Q10".

- **Agent produced:** `scripts/make_interactive_rows.py`, which writes `data/interactive_sales_rows.json` (35,442 rows, about 1 MB: city, campus, beds, price, days on market, sale year and month, miles to campus). Four new sections in `index.html`, Q7 to Q10, whose charts and written answers are recomputed in the browser from those rows each time a setting changes. Ties are all highlighted and all named. Every price-scoped section uses $10,000 to $5,000,000 inclusive, and says so when a typed range was cut back. When nothing matches, the section shows "No sales match these settings". Also `scripts/check_interactive.py` (pandas, reads the CSV directly) and `scripts/check_interactive.js` (drives the page in headless Chromium and compares), and the README sections for both.
- **Checked or changed:** The check ran 42 comparisons, and all pass: Q7 for every bedroom count (19 settings) against pandas, Q8 for six ranges, Q9 for three city and year pairs and a tie, Q10 for three settings and one with no matches. Highlights: Q8 with a maximum of $400,000 counts 12,954 sales, 253 more than a maximum of $399,999, and those 253 are the sales at exactly $400,000. Q8 with a maximum of $99,000,000 counts 28,028 sales, the same as $5,000,000, and the 11 sales over $5,000,000 that have both dates are not counted. Champaign, IL in 2025 has 717 sales, busiest in June with 86. Things that went wrong and were fixed:
  - The first version of the check ran my phone-width test and found a horizontal scroll (the page was 402 px wide in a 360 px window). The cause was the long campus names in the Q10 selector. Fixed by letting the control shrink to the screen.
  - The first run of the check had two failures that were mistakes in the check, not the page: it expected 28,039 sales for the scoped Q8 total, but that number still included the 11 sales over $5,000,000. The correct figure is 28,028. The check was fixed, and the page was not changed.
  - A command that started a separate web server was blocked, so the check now serves the repository itself while it runs.

## 2026-12-08: Rebuild page with Q1-Q6 computed in the browser

- **Asked:** "Read AGENTS.md again. This plan is approved.

Rebuild index.html so it loads data/sales_compact.json once (show a "Loading home sales data…" message until it's ready) and computes every number in JavaScript. Use Chart.js from a CDN for all charts. Write one shared median helper that matches pandas (the average of the two middle values) and parse dates as UTC so days on market is never off by one.

Add sections labeled Q1 to Q6. Each has the question, a written answer with the exact numbers, and a chart with key values labeled on the bars (use the chartjs-plugin-datalabels plugin) and in tooltips:
- Q1 horizontal bar: median valid price of all 18 cities, the top city in an accent color, the rest in a muted color.
- Q2 grouped bar: mean vs median per city (all rows), plus 1–2 sentences on what causes the largest gap (name the sale).
- Q3 slope chart (a line chart with two x positions, "All rows" and "Valid prices", y = rank with 1 at the top): cities that moved are highlighted, and the text lists each change.
- Q4 diverging bar: % change 2024→2025 by campus area, increases and decreases in different colors.
- Q5 bar: median days on market by campus area, slowest and every tied fastest area highlighted.
- Q6 bar: tax as % of sale price by campus area, highest and lowest highlighted.
Q1–Q6 must always use the full dataset and never respond to any filter added later.
Format numbers like $410,000 and 7.6%.

Keep the existing distance-to-campus and Illinois sections, but update them to the new $10,000–$5,000,000 rule. When done, compare every Q1–Q6 number on the page with docs/answer_key.json and list any differences, then fix them. Log this prompt in AGENT_LOG.md and open a PR titled "Rebuild page with Q1–Q6 computed in the browser"."
- **Agent produced:** `scripts/make_sales_compact.py` and `data/sales_compact.json` (neither existed), and a rebuilt `index.html` with Q1-Q6, the distance chart and the Illinois tables, all computed in the browser with one shared pandas-style median and UTC date parsing. README updated.
- **Checked or changed:** `docs/answer_key.json` does not exist in the repository, so the comparison with it could not be done. Instead every Q1-Q6 and distance number was recomputed independently with pandas: no differences. The agent's first Q2 sentence blamed the largest gap (Charlottesville) on its top $10,000,000 sale; the numbers showed that sale explains only $3,318 of the $180,161 gap, so the text was rewritten to say it is a long tail of sales over $5,000,000, and to name the $81,510,000 Athens sale as the most extreme one. Under the new rule no city changes rank in Q3.

## 2026-12-08: Comparison, sortable table, dark mode, responsive layout and methods

- **Asked:** "Read AGENTS.md again. This plan is approved.

1. Side-by-side comparison: two dropdowns to pick two campus areas or two cities, and two columns comparing median sale price, number of sales, median days on market and median miles to campus, plus a small grouped bar chart.
2. A sortable results table of the filtered sales (paginated, for example 25 per page). Clicking a header sorts it, and clicking again reverses it. Show the sort with SVG icons (not text arrow characters), and set aria-sort.
3. A light/dark toggle that remembers the choice and defaults to the system setting. Charts, tooltips, axis text, map tiles, and every control must stay readable in both, and charts redraw when the theme changes.
4. A responsive layout for desktop, tablet and phone. At 375px wide nothing scrolls sideways: tables scroll inside their own box, and controls stack.
5. A "Data and methods" section stating: the $10,000–$5,000,000 price rule and why (it removes the $0 sale and errors, plus 31 sales over $5M up to $81.5M); that days on market is contract_date − list_date with both dates required and blanks never zero; how blanks in garage/basement/fireplace are treated as Unknown; the Q6 tax rule; that listing_id is the key and addresses are never deduplicated; that Q2, Q3 and Q9 use all rows; and the dataset citation from README.md. Add a note that the charts were made with Claude Code, with today's date.

Then test the page in a headless browser at 375px, 768px and 1440px in both themes, and report any problems. Log this prompt and open a PR titled "Add comparison, sortable table, dark mode, responsive layout and methods"."
  A second message, sent while the agent was working, pasted the course's rules for the graded questions (price scope, days on market, the Q6 tax rule, which questions use all rows). It was the answer to the agent's question about what Q2, Q3, Q6 and Q9 meant, because nothing in the repository defined them.
- **Agent produced:** `scripts/make_sales_table.py` and `data/sales_table.json` (35,371 sales from $10,000 to $5,000,000, with the counts the Methods section quotes). A comparison of two campus areas or cities with a table and a grouped bar chart drawn in SVG. A sortable sales table with 25 rows per page, price, bedroom and campus-area filters, SVG sort icons and `aria-sort`. A light/dark toggle that saves the choice and follows the system setting. A responsive layout. A Data and methods section whose numbers are filled in from the JSON.
- **Checked or changed:** The comparison figures for Illinois and Michigan matched a separate Python calculation from the CSV. In a headless browser at 375, 768 and 1440 pixels, in both themes: no console errors, no failed requests and no sideways page scroll. The first version's sales table was cut off at 1440 pixels, so the page was widened and the address column allowed to wrap. Things that needed attention: the request referred to Q2, Q3, Q6 and Q9 and to a map and filters that did not exist, so the agent asked rather than inventing a tax rule. The page has no map, so there are no map tiles to check.

## 2026-12-08: Compact site data and Q1–Q6 answer key

- **Asked:** "Read AGENTS.md and docs/data_description_sheet.md again. The plan below is approved, so you don't need to wait for my approval on it.

We are expanding the site to answer graded questions Q1–Q10. New rules for the whole site:
- "Valid price" = sale_price from $10,000 to $5,000,000, inclusive (this replaces the old "$10,000 or more" rule).
- Campus area = the university column (11 values). City = city + ", " + state (18 values).
- Days on market = contract_date minus list_date in days, only on rows with BOTH dates. A blank is never zero.
- Year and month come from sale_date. Use medians unless told otherwise. listing_id is the key; never deduplicate by address. Report every tied city or campus area.

Step 1. Write scripts/make_site_data.py (standard library only, like the other scripts) that writes data/sales_compact.json with only the columns the browser needs: listing_id, city+state, university, sale_price, sale_date, list_date, contract_date, beds, baths, living_area_sqft, year_built, miles_to_campus, latitude, longitude, has_garage, has_basement, has_fireplace, tax_annual_amount. Keep blanks as null (not 0). Keep the file small (short keys or column arrays). Include ALL 35,442 rows, because Q2, Q3 and Q9 use all rows.

Step 2. Write scripts/answer_key.py that computes Q1–Q6 from the CSV and writes docs/answer_key.json:
Q1 median valid price per city, highest city.
Q2 all rows: mean and median per city, gap = (mean − median)/median, largest gap, and the sales that cause it.
Q3 rank cities by mean price with all rows and with valid prices (rank 1 = highest); every city that changes rank and by how many positions.
Q4 per campus area, % change in median valid price from 2024 to 2025; largest increase; all decreases.
Q5 per campus area, median days on market (valid prices); slowest and fastest, including ties.
Q6 per campus area, sum(tax_annual_amount)/sum(sale_price) using valid prices with tax > 0 and tax < 10% of sale price; highest and lowest.
Cross-check Q1 and Q5 with SQL on the SQLite file.

Show me the answer key in a table, update scripts/README.md, add an AGENT_LOG.md entry with this exact prompt, and open a pull request titled "Add compact site data and Q1–Q6 answer key"."
- **Agent produced:** `scripts/make_site_data.py` (writes `data/sales_compact.json`: 35,442 rows, column arrays, 4.0 MB, about 1 MB compressed) and `scripts/answer_key.py` (writes `docs/answer_key.json`). Updated `scripts/README.md` and the main README's rerun list.
- **Checked or changed:** Both scripts give identical output on a second run. The compact file's blank counts match the data description sheet (for example 6,180 blank list dates, 6 blank sale dates). Q1 and Q5 medians were recomputed in SQL on the SQLite file and match for all 18 cities and 11 campus areas. Note: the old pages still use the "$10,000 or more" rule; they were not changed in this step, so they do not yet use the $5,000,000 upper limit.

## 2026-12-09: Filters, map, range slider, feature filter and shareable links

- **Asked:** "Read AGENTS.md again. This plan is approved.

Add an "Explore the data" section with filters. The filters change the Explore section, but never Q1–Q6.
1. Filters for campus area or city, year, number of bedrooms, and price range (min/max number inputs). Key-number cards (median sale price, number of sales, median days on market) that update automatically.
2. A Leaflet map (from a CDN) with one marker per campus area, placed at the median latitude/longitude of its sales. Clicking a marker filters the Explore charts and key numbers to that area. A "Clear map selection" button resets it. Use map tiles with a dark version for dark mode.
3. A living-area (sq ft) range filter with a two-handle draggable slider AND min/max number inputs that stay in sync both ways.
4. Garage, basement, and fireplace filters, each with Any / Yes / No / Unknown. Blank means Unknown, never No.
5. Save every filter, the map selection, and the Q7–Q10 settings in the URL query string, so opening a copied link restores the same view. Add a "Copy link" button.
6. At least one Explore chart (for example a median price by city bar chart that follows the filters).

Log this prompt and open a PR titled "Add filters, map, range slider, feature filter and shareable links"."
- **Agent produced:** The Explore section in `index.html` (filters, three key-number cards, Leaflet map with light and dark tiles, two-handle slider synced with number boxes, Any/Yes/No/Unknown feature filters, a median-price-by-city chart, "Copy link", "Reset filters"), a short paragraph in Data and methods, and a README section. One event (`interactive-ready`) was added to the Q7-Q10 code so their settings can be restored from a link.
- **Repair needed first:** `main` could not run. PRs #8 and #9 had been merged with unresolved merge-conflict markers left in `index.html`, `data/sales_compact.json`, `README.md` and `AGENT_LOG.md` (the JSON file was not even valid JSON). Nothing was removed: both sides' work was kept. `data/sales_compact.json` is back to the layout `make_sales_compact.py` writes (what Q1-Q6 read). `scripts/make_site_data.py` also wrote that file name in a different layout, so it now writes `data/sales_columns.json`, which Explore reads. The Q7-Q10 accent colour was renamed `--ix-accent`, because it had been overriding the Q1-Q6 accent colour. The Q1-Q6, comparison, sortable table, Q7-Q10 and methods sections are all on the page together again.
- **Checked or changed:** In a headless browser, the key numbers for five filter combinations (campus + year + bedrooms; city + living area + garage; basement Unknown + fireplace No; basement No) match an independent Python calculation from the CSV. Unknown is never counted as No. The slider and number boxes stay in sync (keyboard and real mouse drag). A copied link opened in a new tab restores every filter, the map selection and all Q7-Q10 settings; invalid values in a link are ignored. Q1-Q6 answer text is identical before and after changing Explore filters. No console errors, no sideways scroll at 375, 768 and 1440 px in both themes, and dark mode switches to dark tiles. The sandbox cannot reach the CDNs or the tile server, so the checks used local copies of the same library versions and a stand-in tile image: real map tiles were not seen.

## 2026-12-09: Design round 1, typography and color

- **Asked:** "Read AGENTS.md again. This plan is approved. Design round 1: typography and color.
Replace system-ui with free Google Fonts (one for headings, one for body, for example "Fraunces" + "Inter"). Make headings, body text and captions clearly different in size and weight. Define a small palette as CSS variables (accent, muted, text, secondary text, background, surface, border) with light and dark versions, and use it everywhere: charts, map markers, buttons and inputs. Answer cities and areas (Q1, Q5, Q6, Q7, Q8) use the accent color; everything else uses the muted color. Log this prompt and open a PR titled "Design round 1: typography and color palette" with a short description of what changed."
- **Agent produced:** Fraunces for headings and Inter for body text and captions, with a type scale (title, section, sub-heading, body, caption). Seven palette variables with light and dark values, replacing the old `--surface-1`, `--series-1`, `--alt` and a second accent colour that only Q7 to Q10 used. Q1, Q5, Q6, Q7 and Q8 answers use the accent; all other charts, the map markers, the slider and the Q9 and Q10 columns use the muted color. A short "Design: type and color" section in the README. Only `index.html`, `README.md` and this log changed.
- **Checked or changed:** In a headless browser (light and dark, 1280 and 390 px wide) both fonts load, headings, body and captions render at the intended sizes and weights, and there are no console errors or sideways scroll. Every answer sentence, key-number card, table cell and Q7 to Q10 bar label is identical before and after the change. Text contrast was checked: body text 16.5:1, secondary text 7.2:1 (light), accent text 7.0:1 (light) and 8.9:1 (dark). Two existing problems were found and fixed while doing this: the styles for the Q7 and Q8 bars had been lost when Q1 to Q6 moved to Chart.js, so those bars had no styling (restored in the new palette), and the Light/Dark button did not redraw the Q1 to Q6 charts, so they kept the old colors (they now redraw, and also redraw when the fonts finish loading). Where the prompt did not say: Q5 and Q6 each have two answers (slowest and fastest, highest and lowest), and both use the accent, told apart by their labels; the two-place comparison needs two colors, so it uses the muted color and the secondary text color; the selected map marker is dark instead of accent. The sandbox cannot reach the chart and map CDNs or the map tile server, so the check used local copies of the same library versions and a stand-in tile image; real map tiles were not seen.

## 2026-12-09: Design round 2, layout and controls

- **Asked:** "Read AGENTS.md again. This plan is approved. Design round 2: layout and controls.
Use one spacing scale everywhere, put each Q section in its own card with the same order (question, answer, chart), and add a sticky header with links to each section and the theme toggle. Style every select, number input, slider, checkbox/radio and button to match the site, with hover states and a visible keyboard focus ring. Log this prompt and open a PR titled "Design round 2: layout, spacing and styled controls"."
- **Agent produced:** A seven-step spacing scale (`--space-1` to `--space-7`) that replaces every hard-coded margin, padding and gap; every section is now a card with the same inner order; a sticky header with section links and the theme toggle; one shared style for selects, number boxes, buttons, sliders, checkboxes and radios, with hover states and a Tab-key focus ring. Q7 to Q10 now carry the same "Q" tag and a section id as Q1 to Q6 so the header can link to them. Only `index.html`, `README.md` and this log changed.
- **Checked or changed:** In a headless browser (light and dark, 1280 and 390 px wide) the header stays at the top while scrolling, every card shows the same order, there is no sideways scroll, and there are no script errors. While checking, a select that rendered with a huge arrow on hover was found and fixed. Where the prompt did not say: Q7 to Q10 put their controls between the note and the answer, since they need them; Q1 to Q6 have none. The page has no plain checkboxes, so the checkbox and radio style is ready but only the Any / Yes / No / Unknown radios use radios (shown as buttons). The sandbox cannot reach the CDNs or Google Fonts, so the check used local copies of the same library versions and the fallback fonts; the real fonts and map tiles were not seen.

## 2026-12-09: Design round 3, chart finish and finishing touches

- **Asked:** The prompt below, in full. (It says "This plan is approved": the plan was described and approved earlier in the session, and that earlier message is not part of this record.)

> Read AGENTS.md again. This plan is approved. Design round 3: chart finish and finishing touches.
> Every chart has a title and axis labels. Tooltips use the site's font and colors in both themes. No labels overlap or get cut off at 375px, 768px or 1440px (shorten the long university names on axes if needed, for example "UNC Chapel Hill"). Make the loading and "no sales match" messages look finished. Make capitalization and wording consistent. Add a favicon, and remove any leftover placeholder or template text from the page, README.md and AGENT_LOG.md (the first log entry still says "[Paste the exact prompt…]"). Take headless-browser screenshots at all three widths in both themes, list what still looks rough, and fix it. Log this prompt and open a PR titled "Design round 3: chart polish and finishing touches".

- **Agent produced:** A title above every chart and a title on every axis (Q1 to Q10, distance, Explore); the compare chart gets a legend that names its two bars. One tooltip style: the canvas charts and the new HTML tooltip (Q7 to Q10 and the compare chart, which used the browser's plain `title` tooltips) share the page's font and the `--bg`, `--text`, `--text-secondary` and `--border` colors, so they follow light and dark. Value labels now have their own room at the end of the bars; vertical axes get an explicit width; Q3's column headings no longer rotate. On narrow screens Q7 and Q8 stack each city's name over its bar, and Q9 shows one-letter month names. "Wisconsin-Madison" is now "UW-Madison" on axes and in the compare table. One loading box (spinner), one error box (message and a Reload button), one "No sales match" box (icon, title, hint) for Explore, Q7 to Q10 and the sales table, and a no-JavaScript message. Wording: Minimum/Maximum everywhere (was Lowest/Highest and Smallest/Largest), "$400k" (was "$400K" in Explore), "days" and "miles" written out on axes and labels, "Browse individual sales" (was "Sales, sortable"). A favicon (`favicon.svg`, plus `apple-touch-icon.png` for iPhones) and a page description. Template text removed: the AGENT_LOG outline and its "[Paste the exact prompt…]" entry (the original prompt was never saved, and the entry now says so), the "made with Claude Code on December 8, 2026" line on the page, and the template intro in `scripts/README.md`. No data, script output or number changed.
- **Checked or changed:** Screenshots of every section at 375, 768 and 1440 px in light and dark, before and after. Rough spots found in the first set and fixed: Q1 value labels cut off at 375 px; Q3 column headings rotated and crowded; Q7 bars squeezed to a sliver with overlapping axis numbers at 375 px; Q9 November and December running off the card with colliding month names; Q10 campus name cut off in its menu (now an ellipsis). My own first fix also had a flaw: "Wisconsin-Madison" was cut off on Q4 and axis titles crowded the labels, because Chart.js caps the width of a vertical axis; the charts now set that width themselves. No sideways scroll and no script errors at any of the three widths. Hover tests read the tooltip's font and colors in both themes. `scripts/check_interactive.js` now reads the tooltip from `data-tip` and waits for the charts to finish resizing before its 360 px check; the Q7 to Q10 results still match pandas (41 of 42 checks pass; the other counts blocked font and map requests as console errors, because the sandbox cannot reach those hosts). The sandbox also cannot reach the chart CDNs, Google Fonts or the map tiles, so the check used local copies of the same library versions and a stand-in tile image; the real Fraunces and Inter fonts and real map tiles were not seen.

## 2026-12-09: Sale dots on the Explore map

- **Asked:** "can you add little dots of where all the houses could be in their given cities just as a fun visual addition to the map mainly to for the user to visualise the amount of house in each city"
- **Agent produced:** One small dot per sale on the Explore map, at that sale's own latitude and longitude from the data (no positions were made up or estimated). The dots follow the Explore filters, use the muted color in both themes, and can be switched off with a "Show a dot for every sale" checkbox under the map. A one-line explanation sits above the map and in Data and methods; the README has a short entry. Only `index.html`, `README.md` and this log changed.
- **Checked or changed:** In a headless browser the dot layer draws for Gainesville and Davis (clusters match the cities' shapes), disappears when the box is unchecked, switches color with the theme and gives no script errors. Where the prompt did not say: dots are the sales in the data, not every house that exists in a city, so the text calls them sales. At the first whole-country view the dots of each campus area sit under its marker, so they only become visible after zooming or choosing a city. The sandbox cannot reach the CDNs or the map tiles, so the check used local copies of the same library versions and no map background was seen.

## 2026-12-14: Insights section (P1 and P2)

- **Asked:** The prompt below, in full.

> Read AGENTS.md again. This plan is approved.
>
> Add a section titled "Insights" with two answers of 150–300 words each.
>
> P1 (Data quality): Use problem 3, "Some prices are impossible." Compute and show, with real numbers: the overall median and mean before and after the $10,000–$5,000,000 rule, how each city's mean changes, and the Q3 rank changes (Athens, GA drops from 9th to 11th). Include a before/after table and one chart. Every number must match what the site shows elsewhere.
>
> P2 (Working with a coding agent): Write in first person, using only my notes below. Don't invent experiences.
> My notes: [WRITE YOUR OWN NOTES HERE. Examples from this project you could use: the Pittsboro median showed $876,985.5 until rounding was fixed; the phone axis labels crowded into "$400k$600k"; the old site used only "$10,000 or more" and had to be updated to the $5M cap; Copilot fixed the Pages duplicate-artifact error; how fast building the map or URL sharing was compared with a Jupyter notebook; and which method you prefer and why.]
>
> Log this prompt and open a PR titled "Add Insights section".

- **Agent produced:** An "Insights" section in `index.html`, computed in the browser from the same rows as Q1 to Q6 (no new script or data file). P1 is 216 words, an overall before/after table (sales, median, mean), a table of all 18 cities (mean before, mean after, change, rank by mean before and after, changed rows highlighted) and a bar chart of the change in each city's mean. The text is built from the numbers, so it cannot drift from them. P2 is 228 words. An "Insights" link in the nav and a README entry.
- **Checked or changed:** Overall median is $410,000 before and after; the mean goes from $509,380 to $500,972 (35,442 rows to 35,371). Nine cities have a sale outside the range and nine do not change. Every city mean and rank in the table matches `docs/answer_key.json` Q3, and every all-rows mean matches the Q2 section; the overall figures match a separate calculation from the CSV. Two things in the prompt did not line up, and I did not change either:
  - **Athens 9th to 11th is a rank by mean, not by median.** The site's Q3 ranks by median, and by median no city changes rank. So P1 reports both: by mean, Athens drops from #9 to #11, Madison moves up from #10 to #9 and State College from #11 to #10 (three cities, not one); by median, none.
  - **The notes for P2 were still the template text.** Only the example items that this repository's own record supports were used (the Pittsboro $876,985.5 rounding fix, the move from "$10,000 or more" to the $5M cap, and the way of working in AGENTS.md). The phone axis labels, the Pages duplicate-artifact error, the speed comparison with a Jupyter notebook and the preferred method are not recorded anywhere in the repository, so they are left out rather than invented. P2 can be extended once real notes are supplied.
  - Checked in headless Chromium at 375, 768 and 1440 px in light and dark: no script errors and no sideways scroll. The sandbox cannot reach the chart CDNs, fonts or map tiles, so local copies of the same library versions were used and the real fonts were not seen. A first look at 375 px showed a minus sign wrapping away from its number, which is now fixed.
