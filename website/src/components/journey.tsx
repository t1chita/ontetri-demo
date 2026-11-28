import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCheck,
  CreditCard,
  Heart,
  LockKeyhole,
  MessageCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Conversation } from "@/components/conversation";
import family from "@/assets/georgia-family.jpg";
import { useLang } from "@/lib/i18n";

const copy = {
  ka: {
    labels: { send: "მოგვწერეთ", pay: "გადაიხადეთ", receive: "ოჯახი მიიღებს" },
    eyebrow: "როგორ იმუშავებს",
    title: "თქვენგან — ოჯახამდე.",
    lead: "სამი მარტივი ნაბიჯი.",
    repeat: "შემდეგ ჯერზე უბრალოდ:",
    same: "„იგივე“.",
    track: "გადარიცხვის ნაბიჯები",
    s1h: "„300 ევრო ანას“.",
    s1a: "მოგვწერეთ WhatsApp-ში, ქართულად. სისტემა თანხას და მიმღებს გაიგებს.",
    s1b: "მიუთითეთ მიმღების სახელი და ტელეფონის ნომერი. ახალი აპის ჩამოტვირთვა არ დაგჭირდებათ.",
    s1d: "ერთი შეტყობინებით იწყება.",
    s2h1: "ყველაფერი ჩანს.",
    s2h2: "დადასტურებამდე.",
    s2a: "ნახავთ საკომისიოს, სრულ გადასახდელ თანხას და რამდენს მიიღებს ოჯახი.",
    s2b: "გადაიხდით დაცულ გვერდზე, ბანკიდან ან ბარათით. ბარათის მონაცემები არასოდეს შეგყავთ მიმოწერაში.",
    s2d: "თანხას ლიცენზირებული პარტნიორი მართავს.",
    s3h: "ახლა — ოჯახის ჯერია.",
    s3a: "მიმღები WhatsApp-ზე შეტყობინებას მიიღებს. თავის ქართულ ბარათს ან IBAN-ს ერთხელ დაამატებს და მიღებას დაადასტურებს.",
    s3b: "ოჯახი ლარს ეროვნული ბანკის კურსით მიიღებს. თუ ურჩევნია, ევროს მიღებაც იგეგმება.",
    s3d: "ნაკლები მოქმედება. მეტი სიახლოვე.",
    prev: "წინა ნაბიჯი",
    next: "შემდეგი ნაბიჯი",
    again: "თავიდან ნახვა",
    secure: "დაცული გადახდა",
    example: "საპილოტე მაგალითი",
    initial: "ა",
    forAna: "ანასთვის",
    route: "იტალია → საქართველო",
    amount: "გასაგზავნი თანხა",
    fee: "საკომისიო",
    total: "სულ გადასახდელი",
    cardOnly: "ბარათის მონაცემები — მხოლოდ დაცულ გვერდზე.",
    arrival: "ანა, თქვენთვის თანხაა.",
    arrivalCaption: "მიღება — თქვენს ქართულ ანგარიშზე",
    familyAlt: "ბებია და ბავშვი საქართველოში, სამზარეულოს მაგიდასთან",
    familyCaption: "სახლში, ჩვეულებრივი დღე.",
    disclaimer:
      "ეს მომავალი გადარიცხვის მაგალითია. პილოტს ვამზადებთ — რეალური გადარიცხვები ჯერ ხელმისაწვდომი არ არის.",
  },
  en: {
    labels: { send: "Message us", pay: "Pay", receive: "Family receives" },
    eyebrow: "How it will work",
    title: "From you — to family.",
    lead: "Three simple steps.",
    repeat: "Next time, just:",
    same: "“Same again.”",
    track: "Transfer steps",
    s1h: "“300 euros to Ana.”",
    s1a: "Message us on WhatsApp, in Georgian. The system understands the amount and the recipient.",
    s1b: "Give the recipient's name and phone number. No new app to download.",
    s1d: "It starts with one message.",
    s2h1: "Everything is visible.",
    s2h2: "Before you confirm.",
    s2a: "You see the fee, the full amount to pay and how much your family will receive.",
    s2b: "You pay on a secure page, by bank or by card. Card details are never entered in the chat.",
    s2d: "A licensed partner handles the money.",
    s3h: "Now it's the family's turn.",
    s3a: "The recipient gets a WhatsApp message, adds their Georgian card or IBAN once and confirms receipt.",
    s3b: "Your family receives lari at the National Bank rate. Receiving euros is also planned, if they prefer.",
    s3d: "Fewer steps. More closeness.",
    prev: "Previous step",
    next: "Next step",
    again: "See it again",
    secure: "Secure payment",
    example: "Pilot example",
    initial: "A",
    forAna: "For Ana",
    route: "Italy → Georgia",
    amount: "Amount to send",
    fee: "Fee",
    total: "Total to pay",
    cardOnly: "Card details — only on the secure page.",
    arrival: "Ana, money has arrived for you.",
    arrivalCaption: "Received — to your Georgian account",
    familyAlt: "A grandmother and child in Georgia at the kitchen table",
    familyCaption: "At home, an ordinary day.",
    disclaimer:
      "This is an example of a future transfer. We're preparing the pilot — real transfers are not available yet.",
  },
};

const steps = [
  { id: "send", icon: MessageCircle },
  { id: "pay", icon: CreditCard },
  { id: "receive", icon: Heart },
];

export function Journey() {
  const t = copy[useLang()];
  const [active, setActive] = useState("send");
  const index = steps.findIndex((step) => step.id === active);
  const previous = steps[index - 1];
  const next = steps[index + 1];
  return (
    <section className="section journey-section" id="how">
      <div className="container">
        <div className="journey-heading">
          <div>
            <p className="eyebrow">{t.eyebrow}</p>
            <h2>{t.title}</h2>
          </div>
          <p className="section-lead">
            {t.lead}
            <br />
            {t.repeat} <strong>{t.same}</strong>
          </p>
        </div>
        <Tabs value={active} onValueChange={setActive} activationMode="manual" className="journey">
          <TabsList className="journey-track" aria-label={t.track}>
            {steps.map((step, position) => (
              <TabsTrigger value={step.id} key={step.id} className="journey-stop">
                <span className="journey-stop-icon" aria-hidden="true">
                  {position < index ? <Check /> : <step.icon />}
                </span>
                <span>
                  <small>0{position + 1}</small>
                  {t.labels[step.id as keyof typeof t.labels]}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="journey-body">
            <div className="journey-story">
              <span className="journey-count" aria-hidden="true">
                0{index + 1} <span>/ 03</span>
              </span>
              <TabsContent value="send" forceMount className="journey-copy">
                <h3>{t.s1h}</h3>
                <p>{t.s1a}</p>
                <p>{t.s1b}</p>
                <span className="journey-detail">
                  <MessageCircle /> {t.s1d}
                </span>
              </TabsContent>
              <TabsContent value="pay" forceMount className="journey-copy">
                <h3>
                  {t.s2h1}
                  <br />
                  {t.s2h2}
                </h3>
                <p>{t.s2a}</p>
                <p>{t.s2b}</p>
                <span className="journey-detail">
                  <LockKeyhole /> {t.s2d}
                </span>
              </TabsContent>
              <TabsContent value="receive" forceMount className="journey-copy">
                <h3>{t.s3h}</h3>
                <p>{t.s3a}</p>
                <p>{t.s3b}</p>
                <span className="journey-detail">
                  <Heart /> {t.s3d}
                </span>
              </TabsContent>
              <div className="journey-controls">
                <Button
                  variant="outline"
                  size="icon"
                  disabled={!previous}
                  aria-label={t.prev}
                  title={t.prev}
                  onClick={() => previous && setActive(previous.id)}
                >
                  <ArrowLeft />
                </Button>
                <Button
                  variant="default"
                  className="journey-next"
                  onClick={() => setActive(next?.id ?? "send")}
                >
                  {next ? t.next : t.again}
                  <ArrowRight />
                </Button>
              </div>
            </div>
            <div className="journey-scene">
              <TabsContent value="send" forceMount className="journey-visual">
                <Conversation />
              </TabsContent>
              <TabsContent value="pay" forceMount className="journey-visual payment-preview">
                <div className="payment-preview-heading">
                  <LockKeyhole />
                  <span>
                    {t.secure}
                    <small>{t.example}</small>
                  </span>
                </div>
                <div className="payment-recipient">
                  <span className="recipient-initial">{t.initial}</span>
                  <span>
                    {t.forAna}
                    <small>{t.route}</small>
                  </span>
                </div>
                <dl className="payment-breakdown">
                  <div>
                    <dt>{t.amount}</dt>
                    <dd>€300.00</dd>
                  </div>
                  <div>
                    <dt>{t.fee}</dt>
                    <dd>€3.00</dd>
                  </div>
                  <div className="payment-total">
                    <dt>{t.total}</dt>
                    <dd>€303.00</dd>
                  </div>
                </dl>
                <p className="payment-security">
                  <LockKeyhole /> {t.cardOnly}
                </p>
              </TabsContent>
              <TabsContent value="receive" forceMount className="journey-visual arrival-preview">
                <div className="arrival-message">
                  <span className="message-brand">OnTetri</span>
                  <p>{t.arrival}</p>
                  <strong>852.18 ₾</strong>
                  <span className="arrival-caption">
                    {t.arrivalCaption} <CheckCheck />
                  </span>
                </div>
                <figure className="journey-family">
                  <img src={family} width={1536} height={1024} alt={t.familyAlt} loading="lazy" />
                  <figcaption>{t.familyCaption}</figcaption>
                </figure>
              </TabsContent>
            </div>
          </div>
        </Tabs>
        <p className="journey-disclaimer">{t.disclaimer}</p>
      </div>
    </section>
  );
}
