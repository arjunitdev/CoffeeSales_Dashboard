# Coffee sales — data-science findings

1. **Sales are flat: no trend (+$2.03/month, p = 0.65) and no seasonality (Kruskal-Wallis p = 0.61; lag-12 autocorrelation 0.02).** Average $1,044/month with 34% month-to-month variation — a dip or spike in one month is noise, not a signal.
2. **Best forecast is a flat level: historical median, MAPE 33.0% vs 38.7% for seasonal naive and 86.1% for last-month naive (holdout Dec 2021–Jul 2022).** Expect ~$1,002/month for Sep 2022–Feb 2023 (80% range $752–$1,598); Holt-Winters seasonal did worse (47.3%), so added model complexity buys nothing here.
3. **Only 2.7% of customers ordered more than once (25 of 913); 888 bought exactly once.** Revenue is almost entirely new-customer acquisition — retention is the largest untapped lever, and RFM segmentation has nothing to segment.
4. **The loyalty card shows no uplift: repeat rate 2.9% vs 2.6% (p = 0.84), and cardholders spend less per order ($45.08 vs $49.12, p = 0.014).** As run, the program is not changing behaviour; it needs a redesign or a controlled test before more spend.
5. **Margin is set by bean, not bag size: Liberica 13%, Excelsa 11%, Arabica 9%, Robusta 6%, identical across all four sizes.** Liberica earns 34.7% of profit on 26.7% of sales while Robusta earns 12.0% on 20.0% — shifting mix toward Liberica/Excelsa is the direct profit lever.
6. **Bulk pricing cuts price per 100g by 38.7% from 0.2 kg ($1.86) to 2.5 kg ($1.14), yet 2.5 kg bags deliver 52.4% of all profit.** Because the margin % is fixed, bigger bags mean more profit dollars per order — lead with 2.5 kg.
7. **The United States is 79.0% of sales (712 of 913 customers); the top 10% of customers bring 33.2% of sales.** Results are effectively a US story; Ireland (14.8%) and UK (6.2%) are too thin to model separately.

## Method notes
- Monthly series: 43 complete months, Jan 2019–Jul 2022. August 2022 is partial (data ends 19 Aug, $244) and is excluded from fitting, testing and the forecast output.
- Backtest: fit on Jan 2019–Nov 2021, forecast the 8-month holdout Dec 2021–Jul 2022 in one shot; 11 candidates (naive, seasonal naive, mean, median, MA 3/6/12, SES, damped Holt, Holt-Winters additive seasonal, linear trend). A 1-step rolling-origin check gives the same ranking at the top (median 33.6%, mean/SES 35.0%).
- Forecast refit on all 43 months. 80% interval = forecast + empirical 10th/90th percentiles of 31 one-step rolling errors (−$250 / +$596); it covered 7 of 8 holdout months.
- Trend: OLS of monthly sales on time (R² = 0.005); Spearman rank check p = 0.56. Seasonality: Kruskal-Wallis by calendar month (ANOVA p = 0.61 agrees); Ljung-Box p = 0.57 at lag 12.
- Loyalty: per-customer and per-order comparisons, Mann-Whitney U two-sided; repeat rate by Fisher exact; sales per customer also by 10,000-draw permutation (p = 0.18; Mann-Whitney p = 0.052).
- Economics: margin = Profit Total / Sales; price per 100g averaged over the catalog (one row per product).

## Caveats
- ~22 order lines a month: the median beats seasonal naive by under 6 points of MAPE on 8 test months — treat the top models as tied; the honest message is "flat, ~$1k/month, wide band".
- Margins are fixed percentages per bean in the price list, so "profit drivers" are mix and volume, not pricing behaviour.
- Loyalty status is a single flag with no sign-up date, so the comparison is correlational; the lower AOV may reflect who signs up, not an effect of the card.
- This is a 1,000-line sample dataset; conclusions describe this sample, not a live business.
