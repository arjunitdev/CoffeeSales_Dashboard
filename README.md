# Coffee Sales Analytics

Interactive analytics for an online coffee-bean seller: **1,000 order lines · 957 orders · 913 customers · US, Ireland, UK · Jan 2019 – Aug 19, 2022 · $45.1K sales · $4.52K profit (10.0% margin)**.

A rebuild of my original Excel dashboard as a static web app, with a reproducible Python analysis, statistical tests and a backtested forecast. The workbook and source data are kept in [`original/`](original/).

**Live dashboard:** https://arjunitdev.github.io/CoffeeSales_Dashboard/

![Share of sales vs share of profit by bean](docs/bean-economics.png)

## Key insights

1. **Sales have no trend and no seasonality.** They average $1,044 a month and swing 34% month to month. The trend test gives +$2/month (p = 0.65), and month of year has no effect (Kruskal-Wallis p = 0.61). A single good or bad month is noise.
2. **Growth has stalled.** Sales were $12.2K in 2019, $12.1K in 2020 and $13.8K in 2021 (+13.6%). January–July 2022 is −0.9% on the same months of 2021.
3. **The bean sets the margin.** Liberica earns 13%, Excelsa 11%, Arabica 9% and Robusta 6%, whatever the bag size. Liberica brings 34.7% of profit from 26.7% of sales. Robusta brings 12.0% from 20.0%. Shifting the mix toward Liberica and Excelsa is the only lever on margin.
4. **The 2.5 kg bag is half the business.** It brings 52.7% of sales from 23.7% of bags sold, even though its price per 100 g is 39% lower than the 0.2 kg bag ($1.14 vs $1.86).
5. **Almost nobody buys twice.** Only 2.7% of customers (25 of 913) ordered more than once, so revenue depends entirely on finding new buyers.
6. **The loyalty card changes nothing measurable.** Cardholders repeat at 2.9% vs 2.6% for others (p = 0.84). They spend less per order, $45.08 vs $49.12 (p = 0.014).
7. **The US is 79% of sales.** Ireland is 14.8% and the UK 6.2%. UK orders fell every year, from 24 to 22 to 17, with 5 so far in 2022.

![Monthly sales and forecast](docs/forecast.png)

## Forecast

**About $1,002 a month for Sep 2022 – Feb 2023 (80% range $752 – $1,598).** The series has no trend or seasonality to model, so the best forecast is a flat level, and the honest result is "about $1K a month with a wide range". The 80% range covered 7 of 8 holdout months.

| Model, backtested on Dec 2021 – Jul 2022 | MAPE |
|---|---|
| **Historical median (chosen)** | **33.0%** |
| Simple exponential smoothing | 34.9% |
| Seasonal naive (baseline) | 38.7% |
| Holt-Winters seasonal | 47.3% |
| Last-month naive | 86.1% |

Eleven models were compared in total. The more complex ones did worse.

![Coffee × roast sales](docs/coffee-roast-heatmap.png)

## The dashboard

- **Filters:** period (All, each year, 2022 to date), country, coffee, roast, bag size and loyalty card. Every chart and KPI recomputes in the browser, and filters are kept in the URL.
- **KPIs:** sales, profit, margin, orders, bags, kg and AOV, with a monthly sparkline. Comparisons are full year vs full year, or January–July like for like, and 2022 is labelled as partial.
- **Views:**
  - Key findings
  - Monthly sales with forecast and model leaderboard
  - Bean economics
  - Coffee × roast heatmap
  - Size mix and bulk-price curve
  - Countries
  - Repeat rate, loyalty comparison with live significance tests, and top customers
- **Design:** light and dark themes, a colour-blind-safe palette and a table view behind every chart.

![Size mix](docs/size-mix.png)

## Fixed from the original Excel version

- **The saved view showed 1.4% of revenue.** Slicers were saved on 0.2 kg, Dark roast and loyalty = Yes, so it showed $620 of $45,134.
- **Roast "L" was labelled "Large".** It is Light, the best-selling roast at 38.5% of sales. "Excelsa" was also misspelled.
- **Profit was never used.** Margin, orders, customers and statistical tests are now included.

## Stack

| Layer | Tools |
|---|---|
| Analysis | Python, pandas, statsmodels (ETS, OLS, Ljung-Box), SciPy (Mann-Whitney, Kruskal-Wallis, Fisher) |
| App | Vite 8, React 19, TypeScript (strict), Tailwind CSS 4, Apache ECharts 6 |
| Hosting | Static build, deployed to GitHub Pages by `.github/workflows/deploy-pages.yml` |

```bash
# rebuild data, analyses and dashboard JSON
pip install -r analysis/requirements.txt
python analysis/run_all.py

# run the dashboard (npm run verify checks its numbers against the analysis)
cd dashboard && npm ci && npm run verify && npm run dev
```

## Repository

```
analysis/   build_data.py (joins orders, customers, products) · analyst/ · scientist/ · run_all.py
dashboard/  web app (src/), data the app reads (public/data/), verify script
original/   Excel workbook, screenshot and source data from the first version
docs/       chart images used above
```

## Notes

- **Data:** a 1,000-line sample dataset, so the findings describe this sample, not a live business. The currency isn't stated in the source; amounts are shown in $.
- **Partial month:** August 2022 is partial (data ends Aug 19). It is left out of the forecast and tests and is marked in every chart.
- **Margins:** margins are fixed per bean in the price list, so profit moves only with mix and volume.
- **Loyalty:** the loyalty comparison is correlational. There is no sign-up date.
- **Reproducibility:** every number comes from `analysis/analyst/analysis.py` or `analysis/scientist/analysis.py`. Their write-ups are in each folder's `findings.md`, and the Excel audit is in `analysis/analyst/audit.md`.

**Author:** Arjun S.
