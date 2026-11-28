import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, CheckCircle2, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { waitlistSchema } from "@/lib/ontetri";
import { useLang } from "@/lib/i18n";

const copy = {
  ka: {
    invalid:
      "შეამოწმეთ ველები. ნომერი მიუთითეთ ქვეყნის კოდით, მაგალითად +39. თანხმობა აუცილებელია.",
    failed: "ჩაწერა ვერ მოხერხდა. გთხოვთ, სცადოთ ხელახლა.",
    doneTitle: "თქვენ სიაში ხართ!",
    title: "შემოგვიერთდით პილოტში",
    doneText: "პილოტის შესახებ WhatsApp-ზე დაგიკავშირდებით.",
    text: "დატოვეთ თქვენი ნომერი. როცა პილოტი დაიწყება, მოგწერთ.",
    thanks: "{t.thanks}",
    close: "დახურვა",
    name: "თქვენი სახელი",
    namePh: "ნანა",
    city: "ქალაქი იტალიაში",
    cityPh: "ბოლონია",
    phone: "WhatsApp ნომერი",
    how: "დღეს როგორ აგზავნით თანხას?",
    choose: "აირჩიეთ",
    bank: "ბანკით",
    app: "აპით (Wise, Remitly, Revolut)",
    other: "სხვა გზით",
    monthly: "დაახლოებით რამდენს აგზავნით თვეში?",
    under: "200 ევროზე ნაკლებს",
    mid: "200–500 ევროს",
    over: "500 ევროზე მეტს",
    agree1: "ვეთანხმები",
    agreeLink: "კონფიდენციალურობის წესებს",
    agree2: "და ჩემი მონაცემების გამოყენებას პილოტის შესახებ დასაკავშირებლად.",
    pending: "იწერება…",
    submit: "სიაში ჩაწერა",
    free: "{t.free}",
  },
  en: {
    invalid:
      "Please check the fields. Enter your number with the country code, for example +39. Consent is required.",
    failed: "Sign-up failed. Please try again.",
    doneTitle: "You're on the list!",
    title: "Join the pilot",
    doneText: "We'll contact you on WhatsApp about the pilot.",
    text: "Leave your number. We'll message you when the pilot starts.",
    thanks: "Thank you for your trust. Signing up is free.",
    close: "Close",
    name: "Your name",
    namePh: "Nana",
    city: "City in Italy",
    cityPh: "Bologna",
    phone: "WhatsApp number",
    how: "How do you send money now?",
    choose: "Choose",
    bank: "By bank",
    app: "By app (Wise, Remitly, Revolut)",
    other: "Another way",
    monthly: "Roughly how much do you send per month?",
    under: "Less than 200 euros",
    mid: "200–500 euros",
    over: "More than 500 euros",
    agree1: "I agree to the",
    agreeLink: "privacy policy",
    agree2: "and to my details being used to contact me about the pilot.",
    pending: "Signing up…",
    submit: "Join the list",
    free: "Free. No payment required.",
  },
};

export function Waitlist({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (value: boolean) => void;
}) {
  const t = copy[useLang()];
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const parsed = waitlistSchema.safeParse({
      name: form.get("name"),
      whatsapp: String(form.get("whatsapp")).replace(/[\s()-]/g, ""),
      city: form.get("city"),
      current_service: form.get("current_service"),
      monthly_amount: form.get("monthly_amount"),
      consent: form.get("consent") === "on",
    });
    if (!parsed.success) {
      setError(t.invalid);
      return;
    }
    setPending(true);
    try {
      const { error: insertError } = await supabase.from("waitlist").insert(parsed.data);
      if (insertError) throw insertError;
      setSuccess(true);
    } catch {
      setError(t.failed);
    } finally {
      setPending(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle className="pr-6 leading-relaxed">
          {success ? t.doneTitle : t.title}
        </DialogTitle>
        <DialogDescription className="leading-relaxed">
          {success ? t.doneText : t.text}
        </DialogDescription>
        {success ? (
          <div className="success-state">
            <CheckCircle2 />
            <p className="section-lead mt-5">{t.thanks}</p>
            <Button className="cta mt-5" onClick={() => onOpenChange(false)}>
              {t.close}
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="waitlist-form">
            <div className="form-pair">
              <label>
                <span className="field-label">{t.name}</span>
                <input
                  className="form-input"
                  name="name"
                  required
                  minLength={2}
                  maxLength={100}
                  autoComplete="given-name"
                  placeholder={t.namePh}
                />
              </label>
              <label>
                <span className="field-label">{t.city}</span>
                <input
                  className="form-input"
                  name="city"
                  required
                  minLength={2}
                  maxLength={100}
                  autoComplete="address-level2"
                  placeholder={t.cityPh}
                />
              </label>
            </div>
            <label>
              <span className="field-label">{t.phone}</span>
              <input
                className="form-input"
                type="tel"
                name="whatsapp"
                required
                defaultValue="+39"
                autoComplete="tel"
                placeholder="+39 333 123 4567"
              />
            </label>
            <label>
              <span className="field-label">{t.how}</span>
              <select className="form-input" name="current_service" required defaultValue="">
                <option value="" disabled>
                  {t.choose}
                </option>
                <option>Ria</option>
                <option>Western Union</option>
                <option>MoneyGram</option>
                <option>Intelexpress</option>
                <option value="bank">{t.bank}</option>
                <option value="app">{t.app}</option>
                <option value="other">{t.other}</option>
              </select>
            </label>
            <label>
              <span className="field-label">{t.monthly}</span>
              <select className="form-input" name="monthly_amount" required defaultValue="">
                <option value="" disabled>
                  {t.choose}
                </option>
                <option value="under_200">{t.under}</option>
                <option value="200_500">{t.mid}</option>
                <option value="over_500">{t.over}</option>
              </select>
            </label>
            <label className="consent-row">
              <input type="checkbox" name="consent" required />
              <span>
                {t.agree1}{" "}
                <Link to="/privacy" target="_blank">
                  {t.agreeLink}
                </Link>{" "}
                {t.agree2}
              </span>
            </label>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" className="cta w-full" disabled={pending}>
              {pending ? <LoaderCircle className="animate-spin" /> : <ArrowRight />}{" "}
              {pending ? t.pending : t.submit}
            </Button>
            <p className="small-note text-center m-0">{t.free}</p>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
