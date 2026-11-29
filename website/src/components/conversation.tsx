import { useEffect, useRef, useState } from "react";
import { Check, CheckCheck, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLang } from "@/lib/i18n";

const copy = {
  ka: {
    title: "მიმოწერის მაგალითი",
    replay: "თავიდან ნახვა",
    sent: "300 ევრო ანას",
    typing: "OnTetri წერს…",
    question: "ანასთვის 300 ევროს გაგზავნა გსურთ?",
    receives: "ოჯახი მიიღებს",
    fine: "საკომისიო €4.50 · სულ €304.50",
    yes: "დიახ",
    payment: "გადახდა — დაცულ გვერდზე",
    note: "ეს მხოლოდ მაგალითია, არა რეალური გადარიცხვა.",
  },
  en: {
    title: "Conversation example",
    replay: "Replay",
    sent: "300 euros to Ana",
    typing: "OnTetri is typing…",
    question: "Would you like to send 300 euros to Ana?",
    receives: "Family receives",
    fine: "Fee €4.50 · total €304.50",
    yes: "Yes",
    payment: "Payment — on a secure page",
    note: "This is only an example, not a real transfer.",
  },
};

export function Conversation() {
  const t = copy[useLang()];
  const ref = useRef<HTMLDivElement>(null);
  const [started, setStarted] = useState(false);
  const [run, setRun] = useState(0);
  const [stage, setStage] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStage(6);
      setStarted(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!started) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStage(6);
      return;
    }
    setStage(0);
    const times = [150, 750, 1850, 2900, 3550, 4650];
    const timers = times.map((time, index) => window.setTimeout(() => setStage(index + 1), time));
    return () => timers.forEach(window.clearTimeout);
  }, [started, run]);
  return (
    <div className="conversation-demo" ref={ref}>
      <div className="conversation-heading">
        <span>{t.title}</span>
        <Button
          variant="ghost"
          className="replay-control"
          onClick={() => {
            setStarted(true);
            setRun((value) => value + 1);
          }}
        >
          <RotateCcw /> {t.replay}
        </Button>
      </div>
      <div className="conversation" aria-label={t.title}>
        <div
          className={`message message-sent ${stage >= 1 ? "message-visible" : "message-hidden"}`}
          aria-hidden={stage < 1}
        >
          {t.sent} <CheckCheck />
        </div>
        <div className="reply-slot">
          <div
            className={`typing-indicator ${stage === 2 ? "typing-visible" : ""}`}
            aria-hidden={stage !== 2}
          >
            <span />
            <span />
            <span />
            <span className="sr-only">{t.typing}</span>
          </div>
          <div
            className={`message message-reply ${stage >= 3 ? "message-visible" : "message-hidden"}`}
            aria-hidden={stage < 3}
          >
            <span className="message-brand">OnTetri</span>
            <p>{t.question}</p>
            <div className="message-result">
              <span>{t.receives}</span>
              <strong>852.18 ₾</strong>
            </div>
            <span className="message-fine">{t.fine}</span>
          </div>
        </div>
        <div
          className={`message message-sent message-confirm ${stage >= 4 ? "message-visible" : "message-hidden"}`}
          aria-hidden={stage < 4}
        >
          {t.yes} <CheckCheck />
        </div>
        <div className="payment-slot">
          <div
            className={`typing-indicator ${stage === 5 ? "typing-visible" : ""}`}
            aria-hidden={stage !== 5}
          >
            <span />
            <span />
            <span />
            <span className="sr-only">{t.typing}</span>
          </div>
          <div
            className={`message message-payment ${stage >= 6 ? "message-visible" : "message-hidden"}`}
            aria-hidden={stage < 6}
          >
            <Check /> {t.payment}
          </div>
        </div>
      </div>
      <p className="small-note">{t.note}</p>
    </div>
  );
}
