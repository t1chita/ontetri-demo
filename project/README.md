# Ontetri — Planning Docs

**What Ontetri is:** a WhatsApp-first way for Georgians in Italy to send money to family in Georgia. The sender chats with a bot, pays by card on a secure page, and the family gets lari in their TBC / Bank of Georgia account — no office visit, no code.

**Status:** research and planning only. Nothing technical is being built yet (no bot, no landing page).

## Short answer: is it possible?

**Yes — but only on top of a licensed partner.** Money already moves Italy → Georgia into Georgian bank accounts every day (Western Union, MoneyGram, Wise, Intelexpress). WhatsApp allows financial-services businesses to use its platform, and Félix Pago proves the model at scale in the US. What Ontetri cannot do on day one is hold, convert or pay out money itself — that needs a license in Italy/EU and registration in Georgia. So Ontetri starts as the **WhatsApp experience layer** on top of a licensed remitter, and only later considers its own license.

Full reasoning: [docs/01-feasibility.md](docs/01-feasibility.md)

## Documents

| # | File | What it answers |
|---|---|---|
| 01 | [Feasibility](docs/01-feasibility.md) | Can money move Italy → Georgia via WhatsApp? What blocks it? |
| 02 | [Money flow & business models](docs/02-money-flow.md) | Where the money is taken from, who holds it, the 3 possible models |
| 03 | [Partners](docs/03-partners.md) | Which companies could do the regulated part, and what to ask them |
| 04 | [Regulation](docs/04-regulation.md) | Italy / EU, Georgia, and WhatsApp rules, in plain words |
| 05 | [Plan & tasks](docs/05-plan.md) | Phased plan, task list, decision gates |
| 06 | [Outreach templates](docs/06-outreach-templates.md) | Ready-to-send emails to partners and banks |
| 07 | [Interview script](docs/07-interview-script.md) | Questions for Georgians in Italy |
| 08 | [Risks & open questions](docs/08-risks-and-open-questions.md) | What could kill it, what we still don't know |
| 10 | [Competitor quotes](docs/10-competitor-quotes.md) | Real dated prices for €300 Italy → Georgia: Ria, WU, Wise, Remitly vs OnTetri |
| 11 | [Quote requests](docs/11-quote-requests.md) | Emails asking partners for prices, and how to reach them on a weekend |
| 12 | [Lovable prompt](docs/12-lovable-prompt.md) | The full prompt for building the main website in Lovable |
| 13 | [FigJam content](docs/13-figjam-content.md) | Board content: personas, flows, status, sources, test plan, €300 cost flow (image in docs/assets) |
| 14 | [Fee and costs](docs/14-fee-and-costs.md) | Why 1%, every cost per transfer, Stripe Italy and Adyen price lists |
| 15 | [Team worksheet draft](docs/15-team-worksheet-draft.md) | Hackathon worksheet filled from what we built and measured |
| 17 | [ChatGPT email prompt](docs/17-chatgpt-partner-emails-prompt.md) | Prompt for drafting partner emails in ChatGPT |

## The one-line pitch

> "Ontetri is the WhatsApp front end for sending money from Italy to Georgia. Licensed partners move the money; we remove the office visit and the code."

---
_Planning documents, not legal or financial advice. Licensing, partner terms and policies must be confirmed with the providers and a qualified lawyer. Prepared November 2026._
