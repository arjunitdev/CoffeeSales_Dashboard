"""Coffee sales — forecast, statistical tests, loyalty, repeat, price economics.

Usage: python analysis.py /path/to/coffee_clean.csv [out_dir]
Writes forecast.json and tests.json to out_dir (default: this script's folder)
and prints every number used in findings.md.
"""
import json
import sys
import warnings
from pathlib import Path

import numpy as np
import pandas as pd
from scipy import stats
from statsmodels.tsa.holtwinters import ExponentialSmoothing, SimpleExpSmoothing
from statsmodels.stats.diagnostic import acorr_ljungbox
from statsmodels.tsa.stattools import acf

warnings.filterwarnings("ignore")
rng = np.random.default_rng(42)

CSV = sys.argv[1]
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parent
H_TEST, H_FC, Z80 = 8, 6, stats.norm.ppf(0.9)
r4 = lambda x: None if x is None else round(float(x), 4)

d = pd.read_csv(CSV, parse_dates=["Order Date"])

# ---------------------------------------------------------------- monthly series
m_all = d.set_index("Order Date")["Sales"].resample("MS").sum()
last_day = d["Order Date"].max()
partial = last_day < (last_day + pd.offsets.MonthEnd(0))
y = m_all.iloc[:-1] if partial else m_all          # drop partial Aug-2022
y = y.asfreq("MS").fillna(0.0)
print(f"months used: {y.index[0]:%Y-%m}..{y.index[-1]:%Y-%m} (n={len(y)}); "
      f"dropped partial {m_all.index[-1]:%Y-%m} (data to {last_day:%Y-%m-%d}, sales {m_all.iloc[-1]:.2f})")
print(f"monthly sales mean {y.mean():.2f} sd {y.std():.2f} CV {y.std()/y.mean():.3f}")


# ---------------------------------------------------------------- candidate models
def f_naive(tr, h): return np.repeat(tr.iloc[-1], h)
def f_snaive(tr, h): return np.array([tr.iloc[-12 + (i % 12)] for i in range(h)])
def f_mean(tr, h): return np.repeat(tr.mean(), h)
def f_median(tr, h): return np.repeat(tr.median(), h)
def f_ma(k): return lambda tr, h: np.repeat(tr.iloc[-k:].mean(), h)
def f_ses(tr, h): return SimpleExpSmoothing(tr, initialization_method="estimated").fit().forecast(h).values
def f_holt_damped(tr, h):
    return ExponentialSmoothing(tr, trend="add", damped_trend=True,
                                initialization_method="estimated").fit().forecast(h).values
def f_hw(tr, h):
    return ExponentialSmoothing(tr, trend=None, seasonal="add", seasonal_periods=12,
                                initialization_method="estimated").fit().forecast(h).values
def f_linear(tr, h):
    t = np.arange(len(tr)); b, a = np.polyfit(t, tr.values, 1)
    return a + b * np.arange(len(tr), len(tr) + h)

CANDS = {
    "naive (last month)": f_naive,
    "seasonal naive": f_snaive,
    "historical mean": f_mean,
    "historical median": f_median,
    "moving average (3 mo)": f_ma(3),
    "moving average (6 mo)": f_ma(6),
    "moving average (12 mo)": f_ma(12),
    "ETS (A,N,N) / simple exp. smoothing": f_ses,
    "ETS (A,Ad,N) / damped Holt": f_holt_damped,
    "ETS (A,N,A) / Holt-Winters seasonal": f_hw,
    "linear trend regression": f_linear,
}

train, test = y.iloc[:-H_TEST], y.iloc[-H_TEST:]
mape = lambda a, f: float(np.mean(np.abs((a - f) / a)) * 100)
res = {}
for name, fn in CANDS.items():
    fc = np.asarray(fn(train, H_TEST))
    res[name] = mape(test.values, fc)
for k, v in sorted(res.items(), key=lambda kv: kv[1]):
    print(f"  MAPE {v:7.2f}%  {k}")
best = min(res, key=res.get)
print(f"best: {best}  test {test.index[0]:%Y-%m}..{test.index[-1]:%Y-%m}")

# rolling-origin check (1-step ahead over the same 8 months) for robustness
roll = {}
for name, fn in CANDS.items():
    errs = []
    for i in range(len(y) - H_TEST, len(y)):
        errs.append(abs(y.iloc[i] - fn(y.iloc[:i], 1)[0]) / y.iloc[i])
    roll[name] = float(np.mean(errs) * 100)
print("1-step rolling MAPE:", {k: round(v, 1) for k, v in sorted(roll.items(), key=lambda kv: kv[1])})

# ---------------------------------------------------------------- final forecast + 80% PI
# Interval: empirical 10th/90th percentiles of 1-step rolling-origin errors of the chosen
# method over every month with >=12 months of history (distribution-free; series is noise-like).
fn = CANDS[best]
# The partial month (Aug-2022) is excluded from fitting; forecast it as step 1 and report the
# 6 months after it (Sep-2022..Feb-2023) so the horizon matches the brief.
skip = 1 if partial else 0
point = np.asarray(fn(y, H_FC + skip))[skip:]
errs = np.array([y.iloc[i] - fn(y.iloc[:i], 1)[0] for i in range(12, len(y))])
q_lo, q_hi = np.quantile(errs, [0.1, 0.9])
lo, hi = np.maximum(point + q_lo, 0), point + q_hi
cov = np.mean([(test.iloc[i] >= np.asarray(fn(train, H_TEST))[i] + q_lo) and
               (test.iloc[i] <= np.asarray(fn(train, H_TEST))[i] + q_hi) for i in range(H_TEST)])
print(f"PI error quantiles: {q_lo:.2f} / {q_hi:.2f} (n={len(errs)}); holdout coverage {cov:.3f}")
fidx = pd.date_range(y.index[-1] + pd.offsets.MonthBegin(1 + skip), periods=H_FC, freq="MS")
print("forecast:", [(f"{i:%Y-%m}", round(p, 2), round(l, 2), round(h, 2)) for i, p, l, h in zip(fidx, point, lo, hi)])

baseline = "seasonal naive"
series = [{"month": f"{i:%Y-%m}", "actual": r4(v), "forecast": None, "lo": None, "hi": None}
          for i, v in y.items()]
series += [{"month": f"{i:%Y-%m}", "actual": None, "forecast": r4(p), "lo": r4(l), "hi": r4(h)}
           for i, p, l, h in zip(fidx, point, lo, hi)]
level_like = best in {"historical mean", "historical median", "moving average (3 mo)",
                      "moving average (6 mo)", "moving average (12 mo)",
                      "ETS (A,N,N) / simple exp. smoothing", "naive (last month)"}

# ---------------------------------------------------------------- trend & seasonality tests
t = np.arange(len(y))
lr = stats.linregress(t, y.values)
print(f"trend: slope {lr.slope:.4f}/mo p={lr.pvalue:.4f} R2={lr.rvalue**2:.4f}")
rho, p_rho = stats.spearmanr(t, y.values)
print(f"Spearman (Mann-Kendall-style) rho={rho:.4f} p={p_rho:.4f}")
by_m = [g.values for _, g in y.groupby(y.index.month)]
kw = stats.kruskal(*by_m)
an = stats.f_oneway(*by_m)
print(f"seasonality: Kruskal H={kw.statistic:.3f} p={kw.pvalue:.4f}; ANOVA F={an.statistic:.3f} p={an.pvalue:.4f}")
ac = acf(y.values, nlags=12)
lb = acorr_ljungbox(y.values, lags=[1, 6, 12], return_df=True)
print("ACF lag1 %.3f lag12 %.3f; 95%% band ±%.3f" % (ac[1], ac[12], 1.96 / np.sqrt(len(y))))
print("Ljung-Box:", lb.round(4).to_dict())
yr = y.groupby(y.index.year).agg(["sum", "count", "mean"])
print("by year (complete months):\n", yr.round(2))
cal = y.groupby(y.index.month).mean()
print("calendar-month mean:", cal.round(0).to_dict())

# ---------------------------------------------------------------- loyalty
cust = d.groupby("Customer ID").agg(loyalty=("Loyalty Card", "first"), lines=("Order ID", "size"),
                                    orders=("Order ID", "nunique"), sales=("Sales", "sum"),
                                    profit=("Profit Total", "sum"))
orders = d.groupby("Order ID").agg(loyalty=("Loyalty Card", "first"), sales=("Sales", "sum"))
Y, N = cust[cust.loyalty == "Yes"], cust[cust.loyalty == "No"]
oy, on = orders[orders.loyalty == "Yes"].sales, orders[orders.loyalty == "No"].sales
mw_sales = stats.mannwhitneyu(Y.sales, N.sales, alternative="two-sided")
mw_lines = stats.mannwhitneyu(Y.lines, N.lines, alternative="two-sided")
mw_aov = stats.mannwhitneyu(oy, on, alternative="two-sided")
rep_y, rep_n = (Y.orders > 1).mean(), (N.orders > 1).mean()
fis = stats.fisher_exact([[int((Y.orders > 1).sum()), int((Y.orders == 1).sum())],
                          [int((N.orders > 1).sum()), int((N.orders == 1).sum())]])
# permutation test on difference in mean sales per customer
obs = Y.sales.mean() - N.sales.mean()
s, lab = cust.sales.values, (cust.loyalty == "Yes").values
perm = np.array([s[p].mean() - s[~p].mean() for p in (rng.permutation(lab) for _ in range(10000))])
p_perm = float((np.abs(perm) >= abs(obs)).mean())
print(f"loyalty Yes n={len(Y)} No n={len(N)}; share yes {len(Y)/len(cust):.4f}")
print(f"  lines/cust {Y.lines.mean():.4f} vs {N.lines.mean():.4f} MW p={mw_lines.pvalue:.4f}")
print(f"  sales/cust {Y.sales.mean():.4f} vs {N.sales.mean():.4f} (median {Y.sales.median():.2f} vs "
      f"{N.sales.median():.2f}) MW p={mw_sales.pvalue:.4f} perm p={p_perm:.4f}")
print(f"  AOV {oy.mean():.4f} vs {on.mean():.4f} MW p={mw_aov.pvalue:.4f}")
print(f"  repeat {rep_y:.4f} vs {rep_n:.4f} Fisher p={fis.pvalue:.4f}")
print(f"  sales share loyalty {Y.sales.sum()/cust.sales.sum():.4f}")

# ---------------------------------------------------------------- repeat behaviour
repeat_rate = (cust.orders > 1).mean()
print(f"repeat rate {repeat_rate:.4f} ({int((cust.orders>1).sum())}/{len(cust)}); orders dist "
      f"{cust.orders.value_counts().sort_index().to_dict()}; lines/order {len(d)/d['Order ID'].nunique():.4f}")
rep = cust[cust.orders > 1]
if len(rep):
    gaps = (d.groupby("Customer ID")["Order Date"].agg(lambda s: (s.max() - s.min()).days))[rep.index]
    print(f"  repeaters: median days first->last order {gaps.median():.0f}; sales share "
          f"{rep.sales.sum()/cust.sales.sum():.4f}")
print(f"top 10% customers sales share {cust.sales.sort_values(ascending=False).head(len(cust)//10).sum()/cust.sales.sum():.4f}")

# ---------------------------------------------------------------- economics
eco = d.groupby("Coffee").agg(sales=("Sales", "sum"), profit=("Profit Total", "sum"))
eco["margin"] = eco.profit / eco.sales
eco = eco.sort_values("profit", ascending=False)
print("economics by coffee:\n", eco.round(4))
print("profit share:", (eco.profit / eco.profit.sum()).round(4).to_dict())
prod = d.drop_duplicates("Product ID")
pps = prod.groupby("Size")["Price per 100g"].mean()
print("catalog price/100g by size:", pps.round(4).to_dict(),
      "discount 2.5kg vs 0.2kg: %.4f" % (1 - pps[2.5] / pps[0.2]))
print("line-weighted price/100g:", d.groupby("Size")["Price per 100g"].mean().round(4).to_dict())
sz = d.groupby("Size").agg(sales=("Sales", "sum"), profit=("Profit Total", "sum"), lines=("Sales", "size"),
                           qty=("Quantity", "sum"))
sz["margin"] = sz.profit / sz.sales
sz["profit_share"] = sz.profit / sz.profit.sum()
print("by size:\n", sz.round(4))
cs = d.pivot_table(index="Coffee", columns="Size", values="Profit Total", aggfunc="sum")
print("profit coffee x size:\n", cs.round(2))
print("top cell share %.4f" % (cs.max().max() / cs.values.sum()))
print("margin by coffee x size (catalog):\n",
      prod.assign(m=prod.Profit / prod["Unit Price"]).pivot_table(index="Coffee", columns="Size", values="m").round(4))
ro = d.groupby("Roast").agg(sales=("Sales", "sum"), profit=("Profit Total", "sum"))
ro["margin"] = ro.profit / ro.sales
print("by roast:\n", ro.round(4))
ct = d.groupby("Country").agg(sales=("Sales", "sum"), customers=("Customer ID", "nunique"))
ct["share"] = ct.sales / ct.sales.sum()
print("by country:\n", ct.round(4))
print(f"total sales {d.Sales.sum():.2f} profit {d['Profit Total'].sum():.2f} margin "
      f"{d['Profit Total'].sum()/d.Sales.sum():.4f}")

# ---------------------------------------------------------------- write JSON
note = (f"Monthly sales show no significant trend or seasonality, so the forecast is a flat level estimate "
        f"of about ${point[0]:,.0f}/month with a wide 80% band (${lo[0]:,.0f}–${hi[0]:,.0f}); "
        f"partial Aug-2022 is left out of history and forecast."
        if level_like else
        f"{best} won the 8-month backtest; intervals are empirical 80% bands from 1-step errors.")
forecast = {
    "method": best,
    "backtest": {
        "metric": "MAPE", "value": r4(res[best]),
        "test_period": f"{test.index[0]:%Y-%m}..{test.index[-1]:%Y-%m}",
        "baseline": baseline, "baseline_value": r4(res[baseline]),
        "candidates": [{"name": k, "mape": r4(v)} for k, v in sorted(res.items(), key=lambda kv: kv[1])],
    },
    "series": series,
    "note": note,
}
tests = {
    "trend": {"slope_per_month": r4(lr.slope), "p_value": r4(lr.pvalue)},
    "seasonality": {"test": "Kruskal-Wallis on monthly sales grouped by calendar month", "p_value": r4(kw.pvalue)},
    "loyalty": {
        "customers_yes": int(len(Y)), "customers_no": int(len(N)),
        "sales_per_customer_yes": r4(Y.sales.mean()), "sales_per_customer_no": r4(N.sales.mean()),
        "aov_yes": r4(oy.mean()), "aov_no": r4(on.mean()),
        "repeat_rate_yes": r4(rep_y), "repeat_rate_no": r4(rep_n),
        "test": "Mann-Whitney U, sales per customer (two-sided)", "p_value": r4(mw_sales.pvalue),
    },
    "repeat_rate": r4(repeat_rate),
    "economics": [{"coffee": c, "margin": r4(r.margin), "sales": r4(r.sales), "profit": r4(r.profit)}
                  for c, r in eco.iterrows()],
    "price_per_100g_by_size": [{"size_kg": float(k), "avg_price_per_100g": r4(v)} for k, v in pps.items()],
}
(OUT / "forecast.json").write_text(json.dumps(forecast, indent=2))
(OUT / "tests.json").write_text(json.dumps(tests, indent=2))
print("wrote", OUT / "forecast.json", OUT / "tests.json")
