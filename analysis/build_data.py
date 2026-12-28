"""Build the dashboard dataset from the original workbook's source data.

Reads original/coffeeOrdersData.xlsx and rebuilds every derived column by joining
orders -> customers -> products (the original workbook's lookups mislabel roast
"L" as "Large"; here L = Light, M = Medium, D = Dark). Writes
  analysis/output/coffee_clean.csv     (used by the analyses)
  dashboard/public/data/coffee.json    (compact table for the web app; no emails,
                                        phones or addresses)
"""
import json
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "original" / "coffeeOrdersData.xlsx"
OUT = ROOT / "analysis" / "output"
WEB = ROOT / "dashboard" / "public" / "data"
COFFEE = {"Ara": "Arabica", "Exc": "Excelsa", "Lib": "Liberica", "Rob": "Robusta"}
ROAST = {"L": "Light", "M": "Medium", "D": "Dark"}


def main():
    x = pd.ExcelFile(SRC)
    o = x.parse("orders")[["Order ID", "Order Date", "Customer ID", "Product ID", "Quantity"]]
    c = x.parse("customers")[["Customer ID", "Customer Name", "City", "Country", "Loyalty Card"]]
    p = x.parse("products")
    df = o.merge(c, on="Customer ID", how="left").merge(p, on="Product ID", how="left")
    assert len(df) == len(o) and not df[["Customer Name", "Unit Price"]].isna().any().any()
    df["Sales"] = df["Unit Price"] * df["Quantity"]
    df["Profit Total"] = df["Profit"] * df["Quantity"]
    df["Coffee"] = df["Coffee Type"].map(COFFEE)
    df["Roast"] = df["Roast Type"].map(ROAST)
    OUT.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUT / "coffee_clean.csv", index=False)

    rows = [{
        "date": d.strftime("%Y-%m-%d"), "order": oid, "customer": cid, "name": name,
        "country": country, "loyalty": loyal == "Yes", "coffee": coffee, "roast": roast,
        "sizeKg": float(size), "qty": int(q), "unitPrice": round(float(up), 3),
        "sales": round(float(s), 3), "profit": round(float(pr), 4),
    } for d, oid, cid, name, country, loyal, coffee, roast, size, q, up, s, pr in zip(
        df["Order Date"], df["Order ID"], df["Customer ID"], df["Customer Name"], df["Country"],
        df["Loyalty Card"], df["Coffee"], df["Roast"], df["Size"], df["Quantity"],
        df["Unit Price"], df["Sales"], df["Profit Total"])]
    WEB.mkdir(parents=True, exist_ok=True)
    (WEB / "coffee.json").write_text(json.dumps({"rows": rows, "lastDate": df["Order Date"].max().strftime("%Y-%m-%d")}, separators=(",", ":")))
    print(f"{len(df):,} lines, {df['Order Date'].min():%Y-%m-%d}..{df['Order Date'].max():%Y-%m-%d}, "
          f"sales {df['Sales'].sum():,.2f}, profit {df['Profit Total'].sum():,.2f}")


if __name__ == "__main__":
    main()
