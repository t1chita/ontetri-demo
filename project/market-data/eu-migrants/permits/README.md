# Georgian citizens' legal status in the EU (Eurostat residence permits)

Data on how many Georgian citizens (citizenship = Georgia, code `GE`) hold legal residence in each EU/EFTA country, what kind, and how many become citizens. Pulled from the Eurostat dissemination API on 28 Nov 2026. Everything is official Eurostat data; the only own arithmetic is marked below.

## The short version (31 Dec 2025 unless stated)

| Country | Valid permits | of which 12+ months | Long-term residents | First permits 2025 | Citizenships 2024 | Citizenships 2020–24 | Registered GE citizens 1 Jan 2025 |
|---|---|---|---|---|---|---|---|
| **Italy** | **37,770** | 32,474 | 9,628 | 6,964 | 568 | 1,202 | 36,490 |
| Greece | 25,219 | 25,219 | 3,249 | 1,049 | 250 | 981 | not published |
| Poland | 23,232 | 17,936 | 598 | 10,249 | 20 | 98 | not published |
| Germany | 20,355 | 18,445 | 6,021 | 2,981 | 940 | 2,480 | 36,316 |
| France | 18,150 | 13,598 | 5,862 | 2,003 | 358 | 1,585 | not published |
| Spain | 15,800 | 15,665 | 10,206 | 2,061 | 576 | 2,020 | not published |
| Austria | 2,612 | 2,555 | 1,036 | 286 | 55 | 303 | 3,595 |
| Cyprus | 919 | 825 | 27 | 202 | 8 | 68 | not published |
| **EU‑27** | **162,581** | 143,488 | 40,052 | 29,983 | 3,291* | 10,635* | no EU total |

\* Own sum of the 27 member states. Eurostat's EU‑27 aggregate for Georgian citizenship acquisitions is missing for 2023 and 2024.

What stands out:

- **Italy is the biggest EU host by legal status**, and it grew fastest: 15,285 valid permits at end‑2020 → 37,770 at end‑2025 (2.5×). Italy's permits (37.8k) and registered Georgian citizens (36.5k) agree closely.
- In Italy the reasons are: employment 13,830, family 5,252, education 484, refugee/subsidiary protection 719, **other 17,485**. "Other" is large in Italy and Greece; it typically covers regularisation, residence without a specific reason, and similar national categories (Eurostat does not break it down further). Italy has no national long-term category; its 9,628 long-term residents are all EU long-term (`leg_fram=EU`).
- **Greece and Poland matter but are invisible in population data**: neither publishes Georgian citizens in `migr_pop1ctz`, yet they hold 25k and 23k valid permits. Poland is almost all work permits (21,362 employment; 10,249 first permits in 2025), many shorter or newer; Greece is long-standing (all permits recorded as 12+ months).
- Germany's register count (36,316) is much higher than its permits (20,355). Asylum seekers and people with tolerated status (Duldung) are registered residents but do not hold residence permits; Germany also reports 3,456 refugee and 1,303 subsidiary protection permits for Georgians.
- Few Georgians naturalise: about 3,300 a year EU‑wide, 568 in Italy in 2024.

## Files

| File | Dataset | Contents |
|---|---|---|
| `migr_resvalid_georgia.csv` | [migr_resvalid](https://ec.europa.eu/eurostat/databrowser/view/migr_resvalid/default/table) | All valid permits on 31 Dec, 2019–2025, by `reason` (TOTAL, FAM, EDUC, EMP, RFG refugee, SPROT subsidiary protection, OTH) × `duration` (TOTAL, M3-5, M6-11, M_GE12) |
| `migr_reslong_georgia.csv` | [migr_reslong](https://ec.europa.eu/eurostat/databrowser/view/migr_reslong/default/table) | Long-term residents on 31 Dec, 2019–2025, by `leg_fram` (TOTAL, EU = EU long-term status, NAT = national long-term permits) |
| `migr_resfirst_georgia.csv` | [migr_resfirst](https://ec.europa.eu/eurostat/databrowser/view/migr_resfirst/default/table) | First permits issued per year, 2019–2025, by `reason` (TOTAL, FAM, EDUC, EMP, OTH) × `duration` |
| `migr_acq_georgia.csv` | [migr_acq](https://ec.europa.eu/eurostat/databrowser/view/migr_acq/default/table) | Citizenship acquired by former Georgian citizens, 2015–2024, total age and sex, both `agedef` variants (countries report under one; values are usually identical) |
| `migr_pop1ctz_georgia.csv` | [migr_pop1ctz](https://ec.europa.eu/eurostat/databrowser/view/migr_pop1ctz/default/table) | Georgian citizens on 1 Jan, 2019–2025, total age and sex |
| `summary.csv` | all of the above | One row per reporting country for the latest year (the column names hold the reference dates); `focus=True` marks IT, EL, DE, ES, FR, CY, AT, PL and EU27_2020 |
| `raw/*.json` | | Unmodified JSON‑stat responses from the API |
| `build_permits.py` | | Turns `raw/` into the CSVs: `python3 build_permits.py <path to this folder>` |

Tidy CSV columns: `dataset, geo, geo_name, year, <category columns>, value, flag`. Empty `value` with a flag means Eurostat lists the cell as not available.

Eurostat flags: `b` break in series, `p` provisional, `e` estimated, `u` low reliability, `ep` estimated + provisional, `|N`/`:` not available. The `u` flag appears on 128 cells of `migr_resvalid` (mostly small breakdowns); Italy's 2020 permit breakdown has a series break (`b`).

## How it was fetched

```
https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/<dataset>?format=JSON&lang=EN&citizen=GE&sinceTimePeriod=2019
```

(`sinceTimePeriod=2015` for `migr_acq`; `age=TOTAL&sex=T` for `migr_pop1ctz`.) No API key. Dataset last‑update stamps at download: migr_resvalid 5 Nov 2026, migr_reslong 28 Sep 2026, migr_resfirst 23 Nov 2026, migr_acq 26 Nov 2026, migr_pop1ctz 26 Nov 2026.

Reference dates: permits = stock on **31 December**; first permits = issued during the **calendar year**; citizenship = acquired during the **calendar year** (latest 2024); population = **1 January** (latest 2025). So "end‑2025 permits" and "1 Jan 2025 population" are a year apart.

## Gaps and caveats

- **Undocumented Georgians are not counted anywhere here.** Permits count only legal residents; population registers count only people registered with a municipality. Georgians who overstay the 90‑day visa‑free stay (common in domestic and care work, e.g. in Italy and Greece) appear in neither. Real numbers are higher than these tables; how much higher is unknown.
- **Permits vs. register don't match by design.** Permit data excludes EU citizens (Georgians who also hold an EU passport, e.g. via naturalisation or Greek descent), children in some countries, asylum seekers, and people on tolerated stay. Registers miss people who never register and may lag departures.
- **Population (`migr_pop1ctz`) not published for Georgia** by Greece, Spain, France, Poland, Cyprus, Croatia, Malta; Denmark, Switzerland and Liechtenstein stop after 2022. No EU‑27 total exists for Georgian citizens. (Same gap as in `../README.md`.)
- **EU‑27 aggregates:** `migr_acq` EU‑27 total is missing for 2023–2024 (summary uses own sum). In `migr_resvalid`, the EU‑27 total does not include refugee/subsidiary protection breakdowns and its EDUC value for 2020 is missing, so the reason columns do not add up to the total.
- **Coverage:** permit datasets cover 27 EU states + Iceland, Liechtenstein, Norway, Switzerland, and Serbia from 2024. The UK, Albania and Türkiye appear in the dimension lists but have no Georgian permit data. Türkiye reports registered Georgian citizens (10,725 on 1 Jan 2025), which is in `migr_pop1ctz_georgia.csv` but outside the EU focus.
- **Poland dropped** from 33,461 valid permits (end‑2024) to 23,232 (end‑2025). The cause isn't stated in the data; check before using the trend.
- **Greece**: every permit is recorded as 12+ months in every year, which likely reflects reporting practice rather than reality.
- "Other" reasons are a national catch‑all and differ by country; they are not comparable across countries.

Not legal advice. These are statistics on residence status, not a reading of any country's immigration law.
