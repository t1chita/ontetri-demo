import json, itertools, sys, os
import pandas as pd

OUT = sys.argv[1]
RAW = os.path.join(OUT, "raw")

def tidy(code, keep_filter=None):
    d = json.load(open(os.path.join(RAW, code + ".json")))
    ids, sizes = d["id"], d["size"]
    cats = []
    for k in ids:
        idx = d["dimension"][k]["category"]["index"]
        cats.append(sorted(idx, key=idx.get))
    labels = {k: d["dimension"][k]["category"]["label"] for k in ids}
    status = d.get("status", {})
    rows = []
    for flat, combo in enumerate(itertools.product(*cats)):
        v = d["value"].get(str(flat))
        f = status.get(str(flat), "")
        if v is None and not f:
            continue
        r = dict(zip(ids, combo))
        r["value"] = v
        r["flag"] = f
        rows.append(r)
    df = pd.DataFrame(rows)
    df["geo_name"] = df["geo"].map(labels["geo"])
    df = df.rename(columns={"time": "year"})
    df["year"] = df["year"].astype(int)
    drop = [c for c in ["freq", "unit", "citizen"] if c in df.columns]
    df = df.drop(columns=drop)
    if keep_filter:
        for k, v in keep_filter.items():
            df = df[df[k].isin(v)]
    df.insert(0, "dataset", code)
    cols = ["dataset", "geo", "geo_name", "year"] + [c for c in df.columns if c not in ("dataset", "geo", "geo_name", "year", "value", "flag")] + ["value", "flag"]
    df = df[cols].sort_values(cols[:-2]).reset_index(drop=True)
    return df, d.get("updated")

dfs, upd = {}, {}
dfs["migr_resvalid"], upd["migr_resvalid"] = tidy("migr_resvalid")
dfs["migr_reslong"], upd["migr_reslong"] = tidy("migr_reslong")
dfs["migr_resfirst"], upd["migr_resfirst"] = tidy("migr_resfirst")
dfs["migr_acq"], upd["migr_acq"] = tidy("migr_acq", {"age": ["TOTAL"], "sex": ["T"]})
dfs["migr_pop1ctz"], upd["migr_pop1ctz"] = tidy("migr_pop1ctz")
for k, df in dfs.items():
    df.to_csv(os.path.join(OUT, f"{k}_georgia.csv"), index=False)
    print(k, "updated", upd[k], "rows", len(df), "years", df.year.min(), "-", df.year.max())

def pick(df, **f):
    m = df
    for k, v in f.items():
        m = m[m[k] == v]
    return m.dropna(subset=["value"])

# latest year with data per dataset (based on EU27 aggregate, else max)
def series(df, **f):
    s = pick(df, **f)
    return s.set_index(["geo", "year"])["value"]

rv = series(dfs["migr_resvalid"], reason="TOTAL", duration="TOTAL")
rv12 = series(dfs["migr_resvalid"], reason="TOTAL", duration="M_GE12")
rl = series(dfs["migr_reslong"], leg_fram="TOTAL")
rf = series(dfs["migr_resfirst"], reason="TOTAL", duration="TOTAL")
pop = series(dfs["migr_pop1ctz"])
acq = dfs["migr_acq"].dropna(subset=["value"])
# one agedef per country/year: prefer REACH, else COMPLET
acq = acq.sort_values("agedef", key=lambda s: s.map({"REACH": 0, "COMPLET": 1})).drop_duplicates(["geo", "year"])
acqs = acq.set_index(["geo", "year"])["value"]

names = {}
for df in dfs.values():
    names.update(dict(zip(df.geo, df.geo_name)))

def latest(s, geo, year=None):
    if geo not in s.index.get_level_values(0):
        return None, None
    g = s.loc[geo]
    if year is not None:
        return (g.get(year), year) if year in g.index else (None, year)
    y = g.index.max()
    return g[y], y

Y_RES = max(dfs["migr_resvalid"].dropna(subset=["value"]).year)
Y_FIRST = max(dfs["migr_resfirst"].dropna(subset=["value"]).year)
Y_ACQ = max(acq.year)
Y_POP = max(dfs["migr_pop1ctz"].dropna(subset=["value"]).year)
Y_LONG = max(dfs["migr_reslong"].dropna(subset=["value"]).year)
print("latest years: resvalid", Y_RES, "reslong", Y_LONG, "resfirst", Y_FIRST, "acq", Y_ACQ, "pop", Y_POP)

geos = sorted(set(rv.index.get_level_values(0)) | set(pop.index.get_level_values(0)) | set(acqs.index.get_level_values(0)))
rows = []
for g in geos:
    v, _ = latest(rv, g, Y_RES)
    v12, _ = latest(rv12, g, Y_RES)
    l, _ = latest(rl, g, Y_LONG)
    f, _ = latest(rf, g, Y_FIRST)
    a, _ = latest(acqs, g, Y_ACQ)
    a5 = None
    if g in acqs.index.get_level_values(0):
        gg = acqs.loc[g]
        yrs = [y for y in range(Y_ACQ - 4, Y_ACQ + 1) if y in gg.index]
        a5 = gg[yrs].sum() if yrs else None
        a5n = len(yrs)
    else:
        a5n = 0
    p, _ = latest(pop, g, Y_POP)
    rows.append({
        "geo": g, "country": names.get(g, g),
        f"valid_permits_31dec{Y_RES}": v,
        f"permits_12m_plus_31dec{Y_RES}": v12,
        f"long_term_residents_31dec{Y_LONG}": l,
        f"first_permits_{Y_FIRST}": f,
        f"citizenships_acquired_{Y_ACQ}": a,
        f"citizenships_acquired_{Y_ACQ-4}_{Y_ACQ}": a5,
        "citizenship_years_reported_of_5": a5n,
        f"registered_ge_citizens_1jan{Y_POP}": p,
    })
summ = pd.DataFrame(rows)
summ = summ[~summ.geo.isin(["EU27_2007", "EU28"])]
EU27 = ["AT","BE","BG","CY","CZ","DE","DK","EE","EL","ES","FI","FR","HR","HU","IE","IT","LT","LU","LV","MT","NL","PL","PT","RO","SE","SI","SK"]
ms = summ[summ.geo.isin(EU27)]
i = summ.index[summ.geo == "EU27_2020"][0]
summ["note"] = ""
for c in [f"citizenships_acquired_{Y_ACQ}", f"citizenships_acquired_{Y_ACQ-4}_{Y_ACQ}"]:
    summ.loc[i, c] = ms[c].sum()
summ.loc[i, "citizenship_years_reported_of_5"] = None
summ.loc[i, "note"] = (f"Citizenship columns = own sum of member states (Eurostat EU27 aggregate missing for 2023-{Y_ACQ}); "
    f"registered citizens: no EU27 total published for GE (EL, ES, FR, PL, CY, DK, HR, MT do not publish GE citizens)")
FOCUS = ["IT", "EL", "DE", "ES", "FR", "CY", "AT", "PL"]
AGG = [g for g in summ.geo if g.startswith("EU27") or g.startswith("EU28") or g in ("EFTA",)]
order = {g: i for i, g in enumerate(FOCUS + AGG)}
summ["focus"] = summ.geo.isin(FOCUS + AGG)
summ["_o"] = summ.geo.map(order).fillna(999)
num = [c for c in summ.columns if c not in ("geo", "country", "focus", "_o", "note")]
summ = summ.sort_values(["_o", num[0]], ascending=[True, False]).drop(columns="_o")
for c in num:
    summ[c] = summ[c].astype("Int64")
summ = summ.drop(columns="focus").assign(focus=summ.focus)
summ.to_csv(os.path.join(OUT, "summary.csv"), index=False)
pd.set_option("display.width", 250); pd.set_option("display.max_columns", 20)
show = summ[summ.focus].drop(columns=["focus", "geo", "note"]).set_index("country")
show.columns = ["valid", "valid12m+", "long-term", "first", "acq1y", "acq5y", "acq_yrs", "registered"]
print(show.to_string())
print("\nother countries:")
print(summ[~summ.focus].drop(columns=["focus","note"]).to_string(index=False))
