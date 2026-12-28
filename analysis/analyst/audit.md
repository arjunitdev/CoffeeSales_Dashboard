# Audit — original Excel dashboard (Coffee_Dashboard.xlsx)

**What it shows:** one Dashboard sheet with 3 pivot charts (monthly sales line by coffee type, sales by country bar, top customers bar), 3 slicers (Size, Roast, Loyalty Card) and an Order Date timeline. All three charts read from one pivot cache built on the `orders` sheet (1,000 lines). Sales is the only measure. There is no profit, margin, order count, customer count or KPI card.

## Errors that change the numbers
- **The saved view shows 1.4% of revenue.** Slicers are saved on Size = 0.2 kg, Roast = Dark and Loyalty Card = Yes. The pivots show a grand total of $619.55 against $45,134.26 of actual sales. Recomputing that slice from the clean data gives exactly $619.55, so the filter state is the cause. Anyone opening the file sees a niche slice presented as "Total Coffee Sales".
- **Roast code L is labelled "Large", not "Light".** The formula `IF(J="L","Large",…)` mislabels 333 of 1,000 lines. "Large" then shows up in the Roast slicer next to Medium and Dark, so roast reads like a size.
- **"Excelsa" is spelled "Exelsa"** in the Coffee-name formula (247 lines). The typo flows into the line-chart legend.
- **The "Top 3 customers" chart shows 4 customers.** The Top-3 filter keeps ties (3 customers at $21.87), and the rows are not sorted: $21.87 is listed above $23.31.
- **The country chart isn't sorted by value.** It goes US $494.78, UK $34.62, Ireland $90.15.
- **Profit is never used.** `products` has a Profit column, but `orders` has no profit lookup, so the dashboard can't show margin.

## Data-quality issues
- **206 order lines have a blank Email.** They come from 204 blank emails in `customers`, and the IF wrapper turns each lookup miss into "". `customers` also has 130 blank phone numbers.
- **87 of the 1,000 customers in `customers` never ordered.** Only 913 appear in `orders`.
- **The Loyalty Card XLOOKUP returns 0 when a lookup fails** (`if_not_found = 0`), which would hide a broken key. Today there are 0 error cells and every Customer ID and Product ID resolves.
- **Lookup ranges are inconsistent.** Email uses `$A$1:$A$1001` while the other lookups use `$A$2:$A$1001`. The Roast fallback returns a single space `" "`, not a blank.
- **Sales is consistent.** It equals Quantity × Unit Price on every row (max difference 0.0).

## Build and presentation issues
- **All three pivot tables are named "TotalSales".** Chart series still point at an old file, `[coffeeorder.xlsx]`, rather than this workbook.
- **Labels have typos.** The title reads "COFFEE SALES DASBOARD". The slicer caption is "Roast  name" (double space, from the column header). The chart title is "top  customers".
- **The timeline covers 2019-01-01 to 2022-12-31,** but the data ends 2022-08-19. Nothing marks 2022 as partial, so 2022 looks like a collapse in the line chart.
- **Every value carries a $ sign,** including Irish and UK orders. The currency isn't stated in the source data.
- **The Size slicer shows bare numbers** (0.2, 0.5, 1, 2.5) with no unit.
- **The Dashboard sheet has no cells** (used range A1:A1): only floating charts, slicers and a timeline. The three pivot sheets are staging tabs left visible.
- **The workbook metadata holds the author's personal cloud-storage path and user name.** Strip it before publishing.
