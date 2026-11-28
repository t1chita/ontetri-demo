# market-data — NBG money transfer statistics

Source: National Bank of Georgia (NBG) Power BI report "Money Transfers GE" ("ფულადი გზავნილები"),
https://reports.nbg.gov.ge/f1a77cc6-e0e0-4ce1-b184-238b773e44f2/c69faf55-3aa3-403b-95c8-82bb6b8bf92c

Pulled 2026-11-20. I loaded the public report in headless Chrome and used the report's own
"export data" (summarized) on the main table for each slicer combination. No login. Covers **2012-01 to 2026-10**, monthly
(transfer counts start 2012-03). Totals cross-check: in Oct 2026, the company, country and headline series all sum to $288.56M of inflows.

What NBG counts: transfers through **money transfer systems** (Western Union, Ria, MoneyGram, Intel Express, Koronapay, etc.).
Bank SWIFT transfers are not in these figures. The report filter leaves out one country code (ID 183, probably Georgia itself).

## Files

All CSVs are UTF-8 with BOM, so Excel opens the Georgian text correctly.

| File | Contents |
|---|---|
| `nbg-remittances.xlsx` | All tables below as sheets, plus a `top10-summary` sheet (FY2025, Jan–Oct 2026, Aug–Oct 2026, Oct 2026) |
| `nbg-remittances-totals-monthly.csv` | Total inflow, outflow and net inflow, in **USD** (not thousands) |
| `nbg-remittances-by-company-monthly.csv` | Inflows to Georgia by transfer system: `inflow_usd_thousand`, `transfers_thousand`, `avg_transfer_usd` (my arithmetic: amount ÷ count) |
| `nbg-remittances-by-company-group-monthly.csv` | Same, with NBG's "main systems" grouping (11 named + "Other Systems"); amount only |
| `nbg-remittances-by-country-monthly.csv` | Inflows by sending country: amount, count, avg size; with ISO2, English name, and NBG group (EU / CIS / Other) |
| `nbg-remittances-italy-by-company-monthly.csv` | **Italy → Georgia** inflows by transfer system: amount, count, avg size |
| `nbg-outflows-by-country-monthly.csv` | Outflows from Georgia by destination country (amount only) |

Units: `*_usd_thousand` = thousand USD; `transfers_thousand` = thousand transfers. NBG spells MoneyGram as "Money Gramy" and Koronapay as "Zolotaia Korona".

## Report structure (for re-pulls)

- Page 1 "ფულადი გზავნილები": slicers for direction (inflow / outflow), metric (amount / count), display (volume / average / share),
  breakdown (countries / country groups / systems / main systems), frequency (month / quarter / year), country, system, and date range.
  Has a map, a time-series chart and the main table that these files come from.
- Page 2 (hidden in the nav): YoY growth breakdown, top 5 countries, top 5 systems, last 5 years, country-group pie.
- Page 3: Notes.
- Scripts are in `scraper/` (Node + playwright-core with local Chrome; `build.py` needs pandas, openpyxl, pycountry, and paths in it point to a temp folder). They load the page, use `powerbi.get(container)` to set
  slicer states, then call `exportData` on the pivotTable visual.
