# Coffee sales: findings (data analyst)

Data: 1,000 order lines across 957 orders and 913 customers, 2019-01-02 to 2022-08-19. Totals: $45,134 sales, $4,520 profit, 10.0% margin.

## Findings
1. **Growth has stalled.** Sales went from $12,187 in 2019 to $12,118 in 2020 (−0.6%), then $13,766 in 2021 (+13.6%). Jan–Jul 2022 is −0.9% vs Jan–Jul 2021 ($6,819 vs $6,882). *So what:* 2021's gain has not carried into 2022.
2. **Order count, not basket size, drives revenue.** Orders rose 257 → 297 in 2021 (+15.6%) while AOV slipped $47.15 → $46.35. In Jan–Jul 2022, orders fell 8.0% (162 → 149) and AOV rose 7.7% ($42.48 → $45.77). *So what:* track orders and AOV separately; revenue alone hides which one moved.
3. **Margin is fixed by bean type.** Liberica earns 13%, Excelsa 11%, Arabica 9% and Robusta 6%, identical in every year. Liberica is 26.7% of sales but 34.7% of profit. Robusta is 20.0% of sales and 12.0% of profit. *So what:* margin moves only through mix, so steering demand toward Liberica and Excelsa is the only margin lever in the data.
4. **The 2.5 kg bag is half the business.** It brings 52.7% of sales from 23.7% of bags sold, and margin is about 10% on every size. *So what:* bulk-bag availability and pricing matter most for revenue.
5. **The US carries the business; the UK is shrinking.** The US is 79.0% of sales at $50.05 per customer, against $44.42 in the UK and $48.53 in Ireland. UK orders went 24 → 22 → 17, then 5 in 2022 to date. *So what:* UK is 6.2% of sales and fading; decide whether to fix it or deprioritise it.
6. **Almost every customer buys once.** 97.3% of 913 customers placed one order, and the top 10 customers add up to only 5.8% of sales. *So what:* there's no concentration risk, but revenue depends entirely on finding new buyers.
7. **Light roast is the best seller, at 38.5% of sales.** The original dashboard labelled it "Large". The largest coffee × roast cell is Excelsa Light at $4,797. Roast margins are all 9.95–10.17%. *So what:* roast drives volume, not profit.

## Recommended dashboard layout (priority order)
1. **KPI strip:** Sales, Profit, Margin, Orders, Customers, AOV, kg sold. Show YoY for full years and a Jan–Jul like-for-like toggle, and label 2022 as YTD to 19 Aug.
2. **Monthly sales and profit trend:** a 3-month rolling line over monthly bars, with years overlaid by month for seasonality.
3. **Bean economics:** sales share vs profit share by coffee type (paired bars) with the margin labelled. This shows finding 3.
4. **Coffee × roast heatmap of sales,** with a margin toggle.
5. **Size mix:** sales share vs bag share by size.
6. **Country panel:** sales, share, sales per customer, AOV and orders by year, so the UK trend is visible.
7. **Customer panel:** split of orders per customer (one-time vs repeat), plus a top-10 table showing name, country, sales and share. No contact details.
8. **Data notes:** partial year, fixed margins, currency assumption.

**Filters that matter:** Date range with presets (full year, YTD, Jan–Jul LFL), Country, Coffee type, Roast, Size, Loyalty card. Default to all selected, show active-filter chips and a "reset" button, and never ship with filters saved on. That saved-filter state is why the original view showed 1.4% of revenue.

## Caveats
- **2022 is partial (to 19 Aug).** YoY is shown for full years only; 2022 is compared like-for-like on Jan–Jul.
- **Profit is a fixed per-product amount × quantity.** Margin differences are pure mix effects, not cost or price changes.
- **The currency isn't stated in the source.** Sales are shown as $ for all countries, Ireland and the UK included.
- **Volumes are small.** There are about 20–30 orders a month, and monthly sales swing from $300 (Aug 2020) to $1,798 (Feb 2020); the coefficient of variation is 0.34. UK figures rest on 5–24 orders a year, so read monthly and UK moves as directional.
- **The data may be generated.** Distributions are near-uniform: 334/333/333 lines by roast and 23.7–26.6% of bags per size. That fits a generated teaching dataset, so treat the findings as illustrative.
