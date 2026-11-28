# Migrants in the EU: who lives where (Eurostat, 1 January 2025)

Short summary for OnTetri. All population figures are Eurostat, 1 January 2025, unless another date is given. "Migrants" here means people living in an EU country without its citizenship (Eurostat dataset migr_pop1ctz). Country of birth (migr_pop3ctb) is used as a cross-check.

## The headline numbers

| | People | Source, date |
|---|---|---|
| EU population | 451.3 million | Eurostat migr_pop1ctz, 1 Jan 2025 |
| **Non-EU citizens living in the EU** | **31.2 million (6.9%)** | migr_pop1ctz, 1 Jan 2025 |
| Same, a year earlier | 29.3 million | migr_pop1ctz, 1 Jan 2024 |
| Citizens of another EU country | 14.1 million | migr_pop1ctz, 1 Jan 2025 |
| Born outside the EU (any passport, incl. naturalised) | 47.7 million | migr_pop3ctb, 1 Jan 2025 |
| People under temporary protection after fleeing Ukraine | about 4.38 million | Eurostat, 31 Jan 2026 |

So roughly 45 million people in the EU hold a foreign passport, and about 31 million of them are from outside the EU. The non-EU group grew by 1.8 million in one year.

A note on Ukrainians: most countries already count people under temporary protection in their normal population (for example, Germany shows 1.09 million Ukrainian citizens and 1.31 million under protection). So the two numbers overlap and should not be added together.

## Where the migrants live (top 10 host countries, non-EU citizens)

| # | Country | Non-EU citizens | Share of population | All foreign citizens |
|---|---|---|---|---|
| 1 | Germany | 8.02 M | 9.6% | 12.38 M |
| 2 | Spain | 5.15 M | 10.5% | 6.91 M |
| 3 | France | 4.85 M | 7.0% | 6.47 M |
| 4 | **Italy** | **4.00 M** | 6.8% | 5.37 M |
| 5 | Portugal | 1.38 M | 12.1% | 1.54 M |
| 6 | Austria | 0.91 M | 9.9% | 1.83 M |
| 7 | Netherlands | 0.82 M | 4.6% | 1.59 M |
| 8 | Czechia | 0.78 M | 7.2% | 0.98 M |
| 9 | Belgium | 0.66 M | 5.6% | 1.67 M |
| 10 | Greece | 0.62 M | 6.0% | 0.74 M |

The top four countries hold 71% of all non-EU citizens in the EU. Full list of 27: `eu_host_countries_2025.csv`.

## Where they come from (EU-wide, top 15 citizenships)

| # | Citizenship | People in the EU | Main host countries |
|---|---|---|---|
| 1 | Ukraine | 2.97 M | Germany, Czechia, Italy |
| 2 | Romania (EU) | 2.91 M | Italy, Germany, Spain |
| 3 | Türkiye | 1.77 M | Germany, Austria, Netherlands |
| 4 | Morocco | 1.62 M | Spain, Italy, Germany |
| 5 | Poland (EU) | 1.39 M | Germany, Netherlands, Ireland |
| 6 | Italy (EU) | 1.29 M | Germany, Spain, Belgium |
| 7 | Syria | 1.21 M | Germany, Austria, Netherlands |
| 8 | China | 0.92 M | Italy, Spain, Germany |
| 9 | Brazil | 0.87 M | Portugal, Spain, Italy |
| 10 | India | 0.85 M | Germany, Italy, Portugal |
| 11 | Colombia | 0.77 M | Spain, Germany, Italy |
| 12 | Russia | 0.75 M | Germany, Spain, Estonia |
| 13 | Bulgaria (EU) | 0.71 M | Germany, Spain, Netherlands |
| 14 | Germany (EU) | 0.68 M | Austria, Spain, Netherlands |
| 15 | France (EU) | 0.63 M | Belgium, Spain, Germany |

Important gap: seven countries do not publish a breakdown by citizenship to Eurostat: France (non-EU part), Greece, Poland, Denmark, Croatia, Cyprus and Malta. The ranking above therefore covers 24.5 of the 31.2 million non-EU citizens (79%). It undercounts groups concentrated in those countries, mainly Algerians, Moroccans and Tunisians in France (France's statistics office, INSEE, lists these as its largest groups), Albanians and Georgians in Greece, and Ukrainians and Belarusians in Poland. Full list: `eu_origins_2025.csv`.

## Top origins inside the biggest host countries

**Italy** (5.37 M foreign citizens): Romania 1,053k · Albania 415k · Morocco 412k · China 311k · Ukraine 287k · Bangladesh 214k · Egypt 174k · India 171k · Pakistan 171k · Philippines 153k · Nigeria 132k · Tunisia 124k · Senegal 119k · Peru 116k · Sri Lanka 114k. Moldova: 94k citizens, but 219k people born there (many hold Romanian passports). Georgia: 36.5k.

**Germany** (12.4 M): Türkiye 1,403k · Ukraine 1,085k · Syria 889k · Romania 771k · Poland 723k · Italy 565k · Afghanistan 404k · Croatia 384k · Bulgaria 362k · Kosovo 309k.

**Spain** (6.9 M): Morocco 969k · Colombia 677k · Romania 609k · Venezuela 378k · Italy 346k · UK 266k · Peru 261k · China 238k · Ukraine 202k · Honduras 178k.

**France** (6.5 M): Eurostat only has the EU part (Portugal 571k, Italy 253k, Spain 207k). The non-EU part (4.85 M) is not broken down.

Other hosts (Portugal, Netherlands, Austria, Belgium, Czechia, Sweden, Ireland, Romania), top 15 each: `top_origins_by_host_2025.csv`. Italy by citizenship vs country of birth: `italy_citizenship_vs_birth_2025.csv`.

## Georgians in the EU (cross-check with our NBG data)

Eurostat counts 92.9k Georgian citizens in the 20 EU countries that report detail: Italy 36.5k, Germany 36.3k, Ireland 4.5k, Austria 3.6k, Belgium 3.5k. Greece (likely a large community) is not broken down. These are registered residents only, so they are far below what the remittance flows suggest (Italy sent Georgia $621M in 2025 per NBG). Treat them as a floor. File: `georgians_in_eu_2025.csv`.

## What this means for OnTetri

- Italy is the right first market: 4th-largest migrant population in the EU and the largest Georgian one.
- Italy's own big non-EU communities (Albania, Morocco, China, Ukraine, Bangladesh, Egypt, India, Pakistan, Philippines) are the obvious "next routes from the same country", reusing the same Italian setup.
- Close to Georgia culturally and in language (Russian-speaking, ex-Soviet): Ukraine (2.97 M, the biggest non-EU group in the EU), Moldova (strong in Italy), then much smaller Armenian, Azerbaijani, Kazakh and Uzbek groups (mostly in Germany).
- Germany and Spain are the two biggest sending markets after Italy if OnTetri adds new sending countries.

## Legal status of Georgians (residence permits)

Residence permits, long-term residents, first permits and citizenship acquisitions for Georgian citizens, by country, 2019–2025: see `permits/README.md` and `permits/summary.csv`. Headline: 37,770 valid permits in Italy and 162,581 EU-wide on 31 Dec 2025. Greece (25k) and Poland (23k) don't publish Georgian population counts, but they do report permits.

## Not included yet

World Bank/KNOMAD money flows per corridor (e.g. Italy to Morocco). The bilateral matrix file was not reachable from its old link. It can be added in a follow-up from the World Bank remittance data.

## Sources

- Eurostat migr_pop1ctz, population on 1 January by citizenship (data updated 19 Nov 2026)
- Eurostat migr_pop3ctb, population on 1 January by country of birth (updated 19 Nov 2026)
- Eurostat migr_asytpsm, temporary protection, monthly (updated 18 Nov 2026, latest month Oct 2026)
- Eurostat news release "Temporary protection for 4.38 million in January 2026" (10 Mar 2026)
- Raw Eurostat JSON files: ontetri.ai/market-data/eu-migrants/raw/ on the Mac
