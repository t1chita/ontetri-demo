import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, ArrowDownLeft } from "lucide-react";
import { cardTotal, fallbackQuote } from "@/lib/ontetri";
import { useLang } from "@/lib/i18n";
import { getQuote } from "@/lib/quote.functions";
import { AnimatedAmount } from "@/components/reveal";
import { Button } from "@/components/ui/button";

const copy = {
  ka: {
    send: "თქვენ აგზავნით",
    from: "იტალიიდან",
    amountLabel: "გასაგზავნი თანხა ევროში",
    presets: "ხშირად არჩეული თანხები",
    range: "თანხის არჩევა",
    error: "მიუთითეთ 10-დან 1,000 ევრომდე.",
    fee: "საკომისიო · 1.5% საბანკო გადარიცხვით, 2.5% ბარათით, მინ. €1",
    receives: "ოჯახი მიიღებს",
    to: "საქართველოში",
    rate: "ეროვნული ბანკის კურსით",
    noMarkup: "კურსში დამალული დანაკარგის გარეშე.",
    bank: "სულ · საბანკო გადარიცხვით",
    card: "სულ · ბარათით",
    unavailable: "კურსი დროებით მიუწვდომელია. ნაჩვენებია 28.11.2026-ის მაგალითი.",
    source: "წყარო: საქართველოს ეროვნული ბანკი",
    updating: " · ახლდება…",
    note: "საპილოტე ფასის მაგალითი. ეს არ არის გადარიცხვა.",
  },
  en: {
    send: "You send",
    from: "from Italy",
    amountLabel: "Amount to send in euros",
    presets: "Common amounts",
    range: "Choose an amount",
    error: "Enter between 10 and 1,000 euros.",
    fee: "Fee · 1.5% by bank transfer, 2.5% by card, min. €1",
    receives: "Family receives",
    to: "in Georgia",
    rate: "At the National Bank rate",
    noMarkup: "No hidden loss in the exchange rate.",
    bank: "Total · by bank transfer",
    card: "Total · by card",
    unavailable: "Rate temporarily unavailable. Showing the 28.11.2026 example.",
    source: "Source: National Bank of Georgia",
    updating: " · updating…",
    note: "Pilot pricing example. This is not a transfer.",
  },
};

export function Calculator() {
  const t = copy[useLang()];
  const [input, setInput] = useState("300");
  const [quote, setQuote] = useState(fallbackQuote(300));
  const [unavailable, setUnavailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const fetchQuote = useServerFn(getQuote);
  const amount = Number(input);
  const valid = Number.isFinite(amount) && amount >= 10 && amount <= 1000;
  useEffect(() => {
    if (!valid) return;
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const result = await fetchQuote({ data: amount });
        if (result.sendEur !== amount || !result.withinLimits) throw new Error("Invalid quote");
        if (active) {
          setQuote(result);
          setUnavailable(false);
        }
      } catch {
        if (active) {
          setQuote(fallbackQuote(amount));
          setUnavailable(true);
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [amount, valid, fetchQuote]);
  const sourceDate = quote.rateSource.match(/\d{2}\/\d{2}\/\d{4}/)?.[0] ?? quote.rateSource;
  return (
    <div className="calculator-experience">
      <div className="calculator" aria-busy={loading && valid}>
        <div className="calculator-send">
          <div className="calculator-side-heading">
            <label className="field-label" htmlFor="amount">
              {t.send}
            </label>
            <span className="currency-route">{t.from}</span>
          </div>
          <div className="amount-field">
            <span className="amount-symbol" aria-hidden="true">
              €
            </span>
            <input
              id="amount"
              aria-label={t.amountLabel}
              type="number"
              min={10}
              max={1000}
              step="1"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              aria-invalid={!valid}
              aria-describedby={!valid ? "amount-error" : undefined}
            />
            <span className="currency">EUR</span>
          </div>
          <div className="amount-presets" aria-label={t.presets}>
            {[100, 300, 500].map((preset) => (
              <Button
                key={preset}
                variant="ghost"
                aria-pressed={amount === preset}
                onClick={() => setInput(String(preset))}
              >
                €{preset}
              </Button>
            ))}
          </div>
          <input
            className="amount-range"
            type="range"
            aria-label={t.range}
            min={10}
            max={1000}
            step={10}
            value={valid ? amount : 10}
            onChange={(e) => setInput(e.target.value)}
          />
          <div className="range-labels">
            <span>€10</span>
            <span>€1,000</span>
          </div>
          <div className="calculator-error-slot">
            {!valid && (
              <p id="amount-error" role="alert" className="form-error">
                {t.error}
              </p>
            )}
          </div>
          <div className="calculator-fee">
            <span>{t.fee}</span>
            <strong>€{valid ? <AnimatedAmount value={quote.feeEur} /> : "—"}</strong>
          </div>
        </div>
        <span className="calculator-flow" aria-hidden="true">
          <ArrowRight />
        </span>
        <div className="calculator-receive" aria-live="polite">
          <div className="calculator-side-heading">
            <span className="field-label">{t.receives}</span>
            <span className="currency-route">{t.to}</span>
          </div>
          <div className="receive-row">
            <strong>
              {valid ? <AnimatedAmount value={quote.receive} /> : "—"}{" "}
              <small>{quote.receiveCurrency === "GEL" ? "₾" : "€"}</small>
            </strong>
            <span className="receive-icon">
              <ArrowDownLeft />
            </span>
          </div>
          <div className="calculator-rate">
            <span>{t.rate}</span>
            <strong>€1 = {quote.rate.toFixed(4)} ₾</strong>
          </div>
          <p className="calculator-no-markup">{t.noMarkup}</p>
          <div className="calculator-totals">
            <div className="calculator-total">
              <span>{t.bank}</span>
              <strong>€{valid ? <AnimatedAmount value={quote.totalEur} /> : "—"}</strong>
            </div>
            <div className="calculator-total">
              <span>{t.card}</span>
              <strong>€{valid ? <AnimatedAmount value={cardTotal(quote)} /> : "—"}</strong>
            </div>
          </div>
        </div>
      </div>
      <p className="rate-note">
        {unavailable ? t.unavailable : `${t.source} · ${sourceDate}`}
        {loading && t.updating}
        <br />
        {t.note}
      </p>
    </div>
  );
}
