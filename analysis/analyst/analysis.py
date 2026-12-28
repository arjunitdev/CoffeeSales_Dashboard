"""Executive KPI, mix and country analysis for the coffee-bean sales data.

Usage: python3 analysis.py <coffee_clean.csv> [original_dashboard.xlsx]

Writes kpis.json and mix.json next to this script and prints the supporting
numbers used in findings.md and audit.md (audit checks run only when the
original workbook path is given or found at the default location).
"""
import json
import os
import re
import sys
import zipfile
import xml.etree.ElementTree as ET

import pandas as pd

OUT = os.path.dirname(os.path.abspath(__file__))
DEFAULT_XLSX = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "original", "Coffee_Dashboard.xlsx")


def r4(x):
    return None if x is None or pd.isna(x) else round(float(x), 4)


def load(path):
    d = pd.read_csv(path, parse_dates=["Order Date"])
    d = d.rename(columns={"Size (kg)": "Size"})
    d["kg"] = d["Quantity"] * d["Size"]
    d["Year"] = d["Order Date"].dt.year
    d["Month"] = d["Order Date"].dt.month
    return d


def kpi_block(g):
    sales, profit = g["Sales"].sum(), g["Profit Total"].sum()
    orders = g["Order ID"].nunique()
    return {
        "sales": r4(sales),
        "profit": r4(profit),
        "margin": r4(profit / sales),
        "orders": int(orders),
        "customers": int(g["Customer ID"].nunique()),
        "units": int(g["Quantity"].sum()),
        "kg": r4(g["kg"].sum()),
        "aov": r4(sales / orders),
    }


def kpis(d):
    last = d["Order Date"].max()
    years, prev = [], None
    for y, g in d.groupby("Year"):
        partial = bool(y == last.year and (last.month, last.day) != (12, 31))
        k = {"year": int(y), "partial": partial, **kpi_block(g)}
        # YoY only when both this year and the prior year are full years
        k["sales_yoy"] = r4(k["sales"] / prev["sales"] - 1) if prev and not partial and not prev["partial"] else None
        years.append(k)
        prev = k
    jj = d[d["Month"] <= 7]
    s21 = jj.loc[jj.Year == 2021, "Sales"].sum()
    s22 = jj.loc[jj.Year == 2022, "Sales"].sum()
    return {
        "years": years,
        "totals": kpi_block(d),
        "lfl_2022_vs_2021_jan_jul": {"sales_2021": r4(s21), "sales_2022": r4(s22), "change": r4(s22 / s21 - 1)},
    }


def share_table(d, col, label=None, extra=False):
    tot = d["Sales"].sum()
    rows = []
    for name, g in d.groupby(col):
        s, p = g["Sales"].sum(), g["Profit Total"].sum()
        row = {"name": label(name) if label else name, "sales": r4(s), "profit": r4(p),
               "margin": r4(p / s), "sales_share": r4(s / tot)}
        if extra:
            c, o = g["Customer ID"].nunique(), g["Order ID"].nunique()
            row.update({"customers": int(c), "sales_per_customer": r4(s / c), "aov": r4(s / o)})
        rows.append(row)
    return sorted(rows, key=lambda r: -r["sales"])


def mix(d):
    tot = d["Sales"].sum()
    m = d.groupby(["Coffee", "Roast"])["Sales"].sum()
    cust = (d.groupby("Customer ID")
              .agg(name=("Customer Name", "first"), country=("Country", "first"), sales=("Sales", "sum"))
              .sort_values("sales", ascending=False).head(10))
    return {
        "coffee": share_table(d, "Coffee"),
        "roast": share_table(d, "Roast"),
        "size": share_table(d, "Size", label=lambda s: f"{s:g} kg"),
        "country": share_table(d, "Country", extra=True),
        "matrix": [{"coffee": c, "roast": r, "sales": r4(v)} for (c, r), v in m.items()],
        "top_customers": [{"name": x["name"], "country": x["country"], "sales": r4(x["sales"]),
                           "share": r4(x["sales"] / tot)} for _, x in cust.iterrows()],
    }


def out_uk(d, year):
    return d.loc[(d.Country == "United Kingdom") & (d.Year == year), "Sales"].sum()


def supporting(d):
    """Extra numbers quoted in findings.md."""
    tot = d["Sales"].sum()
    out = {}
    cs = d.groupby("Customer ID")["Sales"].sum().sort_values(ascending=False)
    out["customers_total"] = int(cs.size)
    out["top10_customer_share"] = r4(cs.head(10).sum() / tot)
    out["top10pct_customer_share"] = r4(cs.head(int(round(cs.size * 0.10))).sum() / tot)
    oc = d.groupby("Customer ID")["Order ID"].nunique()
    out["customers_with_1_order_share"] = r4((oc == 1).mean())
    out["lines_per_order"] = r4(len(d) / d["Order ID"].nunique())
    out["orders_spanning_dates"] = int((d.groupby("Order ID")["Order Date"].nunique() > 1).sum())
    ms = d.set_index("Order Date")["Sales"].resample("MS").sum()
    full = ms[ms.index < "2022-08-01"]
    out["monthly_sales_mean"] = r4(full.mean())
    out["monthly_sales_cv"] = r4(full.std() / full.mean())
    out["monthly_sales_min"] = [str(full.idxmin().date()), r4(full.min())]
    out["monthly_sales_max"] = [str(full.idxmax().date()), r4(full.max())]
    q = d.groupby(d["Order Date"].dt.quarter)["Sales"].sum()
    out["sales_share_by_quarter_all_years"] = {int(k): r4(v / tot) for k, v in q.items()}
    out["units_share_by_size"] = {f"{k:g} kg": r4(v) for k, v in (d.groupby("Size")["Quantity"].sum() / d["Quantity"].sum()).items()}
    out["sales_by_year_country"] = {f"{y}|{c}": r4(v) for (y, c), v in d.groupby(["Year", "Country"])["Sales"].sum().items()}
    pt = d["Profit Total"].sum()
    out["profit_share_by_coffee"] = {k: r4(v / pt) for k, v in d.groupby("Coffee")["Profit Total"].sum().items()}
    out["sales_share_by_coffee"] = {k: r4(v / tot) for k, v in d.groupby("Coffee")["Sales"].sum().items()}
    out["margin_by_coffee_by_year"] = {f"{c}|{y}": r4(g["Profit Total"].sum() / g["Sales"].sum())
                                       for (c, y), g in d.groupby(["Coffee", "Year"])}
    jj = d[d["Month"] <= 7]
    lfl = jj.groupby(["Country", "Year"])["Sales"].sum().unstack()
    out["lfl_jan_jul_by_country"] = {c: {"2021": r4(r[2021]), "2022": r4(r[2022]), "change": r4(r[2022] / r[2021] - 1)}
                                     for c, r in lfl.iterrows()}
    lo = jj.groupby("Year")["Order ID"].nunique()
    out["lfl_jan_jul_orders"] = {"2021": int(lo[2021]), "2022": int(lo[2022])}
    out["lfl_jan_jul_aov"] = {str(y): r4(jj.loc[jj.Year == y, "Sales"].sum() / lo[y]) for y in (2021, 2022)}
    out["uk_sales_2020_to_2021"] = r4(out_uk(d, 2021) / out_uk(d, 2020) - 1)
    uk = d[d.Country == "United Kingdom"]
    out["uk_orders_by_year"] = {int(y): int(g["Order ID"].nunique()) for y, g in uk.groupby("Year")}
    out["units_share_2_5kg"] = r4(d.loc[d.Size == 2.5, "Quantity"].sum() / d["Quantity"].sum())
    out["avg_unit_price"] =r4(d["Sales"].sum() / d["Quantity"].sum())
    out["orders_by_year"] = {int(y): int(g["Order ID"].nunique()) for y, g in d.groupby("Year")}
    out["aov_by_year"] = {int(y): r4(g["Sales"].sum() / g["Order ID"].nunique()) for y, g in d.groupby("Year")}
    return out


def audit(xlsx, d):
    """Read the original workbook's saved state straight from its XML parts."""
    ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    z = zipfile.ZipFile(xlsx)
    res = {}
    cache = ET.fromstring(z.read("xl/pivotCache/pivotCacheDefinition1.xml"))
    fields = cache.findall(".//m:cacheField", ns)
    names = [f.get("name") for f in fields]
    shared = {}
    for i, f in enumerate(fields):
        si = f.find("m:sharedItems", ns)
        shared[i] = [x.get("v") for x in si] if si is not None else []
    res["cache_items"] = {names[i]: v for i, v in shared.items() if 0 < len(v) <= 10}
    pivots = {}
    for i in (1, 2, 3):
        p = ET.fromstring(z.read(f"xl/pivotTables/pivotTable{i}.xml"))
        hidden = {}
        for j, pf in enumerate(p.find("m:pivotFields", ns)):
            its = pf.find("m:items", ns)
            h = [shared[j][int(it.get("x"))] for it in (its if its is not None else [])
                 if it.get("h") == "1" and shared.get(j)]
            if h:
                hidden[names[j]] = h
        pivots[i] = {"name": p.get("name"), "hidden_items": hidden,
                     "rows": [names[int(f.get("x"))] for f in p.findall("m:rowFields/m:field", ns)]}
    res["pivots"] = pivots
    tl = z.read("xl/timelineCaches/timelineCache1.xml").decode()
    res["timeline_selection"] = re.search(r'<selection startDate="([^"]+)" endDate="([^"]+)"', tl).groups()
    drawing = z.read("xl/drawings/drawing1.xml").decode()
    res["dashboard_text"] = re.findall(r"<a:t>([^<]*)</a:t>", drawing)[:2]
    res["chart_sources"] = [re.findall(r"<c:name>([^<]*)</c:name>", z.read(f"xl/charts/chart{i}.xml").decode())
                            for i in (1, 2, 3)]
    res["chart_titles"] = ["".join(re.findall(r"<a:t>([^<]*)</a:t>", z.read(f"xl/charts/chart{i}.xml").decode())[:2])
                           for i in (1, 2, 3)]
    z.close()

    import openpyxl, warnings
    warnings.filterwarnings("ignore")
    wf = openpyxl.load_workbook(xlsx)
    wv = openpyxl.load_workbook(xlsx, data_only=True)
    o = wf["orders"]
    hdr = [c.value for c in o[1]]
    res["orders_formula_row2"] = {h: c.value for h, c in zip(hdr, o[2]) if isinstance(c.value, str) and c.value.startswith("=")}
    ov = pd.DataFrame(list(wv["orders"].iter_rows(min_row=2, values_only=True)), columns=hdr)
    res["orders_blank_email"] = int((ov["Email"].isna() | (ov["Email"] == "")).sum())
    res["orders_error_cells"] = int(ov.astype(str).apply(lambda s: s.str.startswith("#")).sum().sum())
    res["orders_has_profit_col"] = any("rofit" in str(h) for h in hdr)
    cv = pd.DataFrame(list(wv["customers"].iter_rows(min_row=2, values_only=True)),
                      columns=[c.value for c in wv["customers"][1]])
    res["customers_rows"] = len(cv)
    res["customers_blank_email"] = int(cv["Email"].isna().sum())
    res["customers_blank_phone"] = int(cv["Phone Number"].isna().sum())
    res["customers_without_orders"] = int((~cv["Customer ID"].isin(ov["Customer ID"])).sum())
    res["roast_label_counts"] = ov["Roast  name"].value_counts().to_dict()
    res["coffee_label_counts"] = ov["Coffee name"].value_counts().to_dict()
    res["sales_recalc_maxdiff"] = r4((ov["Sales"] - ov["Quantity"] * ov["Unit Price"]).abs().max())
    shown = {}
    for s in ("TotalSales", "CountryBarChart", "Top3Customers"):
        rows = [r for r in wv[s].iter_rows(values_only=True) if any(v is not None for v in r)]
        shown[s] = rows
    res["shown_grand_total"] = r4([r for r in shown["CountryBarChart"] if r[0] == "Grand Total"][0][1])
    res["shown_country_order"] = [r[0] for r in shown["CountryBarChart"][1:-1]]
    res["shown_top_customers"] = [(r[0], r4(r[1])) for r in shown["Top3Customers"][1:-1]]
    res["dashboard_sheet_dims"] = wv["Dashboard"].dimensions
    full = ov["Sales"].sum()
    res["full_sales_total"] = r4(full)
    res["shown_share_of_full"] = r4(res["shown_grand_total"] / full)
    sl = d[(d["Size"] == 0.2) & (d["Roast"] == "Dark") & (d["Loyalty Card"] == "Yes")]
    res["recomputed_slice_0.2kg_dark_loyalty"] = r4(sl["Sales"].sum())
    return res


def main():
    d = load(sys.argv[1])
    k, m = kpis(d), mix(d)
    with open(os.path.join(OUT, "kpis.json"), "w") as f:
        json.dump(k, f, indent=2)
    with open(os.path.join(OUT, "mix.json"), "w") as f:
        json.dump(m, f, indent=2)
    print(json.dumps({"supporting": supporting(d)}, indent=1, default=str))
    xlsx = sys.argv[2] if len(sys.argv) > 2 else DEFAULT_XLSX
    if os.path.exists(xlsx):
        print(json.dumps({"audit": audit(xlsx, d)}, indent=1, default=str))


if __name__ == "__main__":
    main()
