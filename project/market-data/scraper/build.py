import pandas as pd, json, pycountry, io
O='pw/out/'; D='/Users/temuri/Documents/ontetri.ai/market-data/'
def rd(f, dim):
    df=pd.read_csv(O+f, encoding='utf-8-sig'); df.columns=[dim,'month','v']
    df['month']=pd.to_datetime(df['month']).dt.strftime('%Y-%m'); return df
def merge(a,c,dim):
    m=rd(a,dim).rename(columns={'v':'inflow_usd_thousand'}).merge(rd(c,dim).rename(columns={'v':'transfers_thousand'}),on=[dim,'month'],how='outer')
    m['avg_transfer_usd']=(m.inflow_usd_thousand/m.transfers_thousand).round(0)
    return m.sort_values(['month',dim]).reset_index(drop=True)
sysm=merge('x_sys_amount.csv','x_sys_count.csv','company')
ita=merge('x_italy_sys_amount.csv','x_italy_sys_count.csv','company')
grp=rd('x_mainsys_amount.csv','company_group').rename(columns={'v':'inflow_usd_thousand'}).sort_values(['month','company_group'])
coun=merge('x_country_amount.csv','x_country_count.csv','country_ka')
out=rd('x_out_country_amount.csv','country_ka').rename(columns={'v':'outflow_usd_thousand'})
# country codes from map visual
p0=json.load(open(O+'page0_visuals.json'))
mp=[v for v in p0 if v['type']=='filledMap'][0]['data']
mdf=pd.read_csv(io.StringIO(mp)); mdf=mdf.iloc[:,:3]; mdf.columns=['iso2','country_group_ka','country_ka']
def en(c):
    try: return pycountry.countries.get(alpha_2=c).name
    except Exception: return {'XK':'Kosovo'}.get(c,'')
mdf['country_en']=mdf.iso2.fillna('').map(en)
grpmap={'ევროკავშირის ქვეყნები':'EU','დსთ-ს ქვეყნები':'CIS','დანარჩენი ქვეყნები':'Other'}
mdf['country_group']=mdf.country_group_ka.map(grpmap)
mdf=mdf.drop(columns='country_group_ka').drop_duplicates('country_ka')
coun=coun.merge(mdf,on='country_ka',how='left')[['month','country_en','country_ka','iso2','country_group','inflow_usd_thousand','transfers_thousand','avg_transfer_usd']]
out=out.merge(mdf,on='country_ka',how='left')[['month','country_en','country_ka','iso2','country_group','outflow_usd_thousand']].sort_values(['month','country_ka'])
coun=coun.sort_values(['month','country_ka'])
# totals combo chart
cb=[v for v in p0 if v['type']=='lineStackedColumnComboChart'][0]['data']
t=pd.read_csv(io.StringIO(cb)); t.columns=['month','dir','usd','net']
t['month']=pd.to_datetime(t.month).dt.strftime('%Y-%m')
tot=t.pivot_table(index='month',columns='dir',values='usd').rename(columns={'ჩარიცხვა':'inflow_usd','გადარიცხვა':'outflow_usd'}).reset_index()
tot['outflow_usd']=-tot['outflow_usd']; tot['net_inflow_usd']=tot.inflow_usd-tot.outflow_usd
files={'nbg-remittances-totals-monthly.csv':tot,'nbg-remittances-by-company-monthly.csv':sysm,'nbg-remittances-by-company-group-monthly.csv':grp,
       'nbg-remittances-by-country-monthly.csv':coun,'nbg-remittances-italy-by-company-monthly.csv':ita,'nbg-outflows-by-country-monthly.csv':out}
for k,v in files.items(): v.to_csv(D+k,index=False,encoding='utf-8-sig')
# summaries
def yr(df,dim,val='inflow_usd_thousand',cnt='transfers_thousand'):
    df=df.copy(); df['year']=df.month.str[:4]; return df
def top(df,dim,months,n=10):
    s=df[df.month.isin(months)].groupby(dim)[['inflow_usd_thousand']+(['transfers_thousand'] if 'transfers_thousand' in df else [])].sum().sort_values('inflow_usd_thousand',ascending=False)
    s['share_pct']=(100*s.inflow_usd_thousand/s.inflow_usd_thousand.sum()).round(1)
    if 'transfers_thousand' in s: s['avg_transfer_usd']=(s.inflow_usd_thousand/s.transfers_thousand).round(0)
    return s.head(n).round(1)
y25=[f'2025-{m:02d}' for m in range(1,13)]; ytd=[f'2026-{m:02d}' for m in range(1,11)]; q=['2026-08','2026-09','2026-10']
summ={}
for lbl,ms in [('FY2025',y25),('Jan-Oct 2026',ytd),('Aug-Oct 2026',q),('Oct 2026',['2026-10'])]:
    summ[f'company {lbl}']=top(sysm,'company',ms); summ[f'country {lbl}']=top(coun.assign(c=coun.country_en.fillna(coun.country_ka)),'c',ms)
    summ[f'italy-company {lbl}']=top(ita,'company',ms)
with pd.ExcelWriter(D+'nbg-remittances.xlsx') as w:
    for k,v in files.items(): v.to_excel(w,sheet_name=k.replace('nbg-','').replace('-monthly.csv','').replace('.csv','')[:31],index=False)
    r=0
    for k,v in summ.items():
        pd.DataFrame([[k]]).to_excel(w,sheet_name='top10-summary',startrow=r,index=False,header=False); v.to_excel(w,sheet_name='top10-summary',startrow=r+1); r+=len(v)+4
for k,v in summ.items(): print('\n##',k); print(v.to_string())
# consistency
print('\ncheck Oct26 totals: combo',tot[tot.month=='2026-10'].inflow_usd.values/1e3,'sys',sysm[sysm.month=='2026-10'].inflow_usd_thousand.sum(),'coun',coun[coun.month=='2026-10'].inflow_usd_thousand.sum())
print('FY totals', tot[tot.month.str[:4].isin(['2024','2025'])].groupby(tot.month.str[:4]).inflow_usd.sum()/1e6)
print(coun[coun.country_en.isna()].country_ka.unique()[:20])
