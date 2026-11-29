import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUpRight,
  MessageCircle,
  Plus,
  House,
  Route as RouteIcon,
  Calculator as CalculatorIcon,
  CircleHelp,
  UserRoundPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Brand, LangSwitch } from "@/components/ontetri-shell";
import { useLang } from "@/lib/i18n";
import { Waitlist } from "@/components/waitlist";
import { Calculator } from "@/components/calculator";
import { Reveal } from "@/components/reveal";
import { config } from "@/lib/ontetri";
import everyday from "@/assets/italy-everyday.jpg";
import mobileEveryday from "@/assets/italy-everyday-mobile.jpg";
import { Journey } from "@/components/journey";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "OnTetri — ოჯახთან, უფრო ახლოს" },
      {
        name: "description",
        content:
          "იტალიიდან საქართველოში თანხის გაგზავნა ქართულენოვანი WhatsApp მიმოწერით. საკომისიო 1.5% საბანკო გადარიცხვით, 2.5% ბარათით, და ეროვნული ბანკის კურსი. შემოგვიერთდით პილოტში.",
      },
      { property: "og:title", content: "OnTetri — ოჯახთან, უფრო ახლოს" },
      {
        property: "og:description",
        content: "თანხა ოჯახს, ქართულად და მარტივად — WhatsApp-ში. OnTetri სატესტო რეჟიმშია.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const copy = {
  ka: {
    chapters: ["მთავარი", "როგორ მუშაობს", "რა ღირს", "კითხვები", "პილოტი"],
    shorts: ["მთავარი", "გზა", "თანხა", "კითხვები", "პილოტი"],
    join: "პილოტში ჩაწერა",
    heroAlt: "ქალი იტალიის ქუჩაზე ტელეფონით",
    status: "იტალია → საქართველო · სატესტო რეჟიმი",
    statement: ["თანხა ოჯახს.", "ერთი შეტყობინებით."],
    description: ["WhatsApp-ში, ქართულად.", "ახალი აპის, ოფისისა და რიგის გარეშე."],
    demo: "სცადეთ დემო",
    heroNote: "პილოტს ვამზადებთ. დემო მხოლოდ სატესტო მომხმარებლებს პასუხობს.",
    explore: "როგორ მუშაობს",
    location: "იტალია, ყოველდღიურობა.",
    priceEyebrow: "რა ღირს",
    priceTitle: ["თქვენი თანხა.", "ოჯახის თანხა."],
    priceLead: [
      "1.5% საბანკო გადარიცხვით, 2.5% ბარათით, მინიმუმ €1.",
      "ოფიციალური კურსი. ყველა ხარჯი — წინასწარ.",
    ],
    compare: "სხვა სერვისებთან შედარება · €300",
    pilotTag: " · პილოტი",
    cost: "ხარჯი ≈",
    compareNote:
      "საჯარო კალკულატორები, 28.11.2026. €300 ქართულ ანგარიშზე ლარში; Wise — ბანკიდან გადახდა. სრული ხარჯი: საკომისიო და კურსის სხვაობა ეროვნული ბანკის კურსთან. ფასები ყოველდღიურად იცვლება. OnTetri — საპილოტე მაგალითი, საბანკო გადარიცხვით.",
    faqEyebrow: "კითხვები",
    faqTitle: "კარგი კითხვებია.",
    faqLead: "პასუხები — პირდაპირ.",
    pilotEyebrow: "OnTetri / საპილოტე პროგრამა",
    pilotTitle: "იყავით პირველებს შორის.",
    pilotLead: [
      "დატოვეთ ნომერი. პილოტის შესახებ მოგწერთ.",
      "ჩაწერა უფასოა და გადახდას არ მოითხოვს.",
    ],
    survey: "გაგვიზიარეთ გამოცდილება",
    privacy: "კონფიდენციალურობა",
    sections: "განყოფილებები",
    nav: "მთავარი ნავიგაცია",
    faqs: [
      [
        "რა ღირს თანხის გაგზავნა?",
        "საპილოტე საკომისიოა 1.5% საბანკო გადარიცხვით, 2.5% ბარათით, მინიმუმ 1 ევრო. მაგალითად, 300 ევროს გაგზავნისას საბანკო გადარიცხვით საკომისიო 4.50 ევროა და სულ იხდით 304.50 ევროს; ბარათით — 307.50 ევროს. ოჯახი თანხას ეროვნული ბანკის კურსით მიიღებს, კურსში დამატებითი დანაკარგის გარეშე.",
      ],
      [
        "რამდენ ხანში მივა თანხა?",
        "ზუსტ დროს პილოტის დაწყებამდე დავადასტურებთ. დრო დამოკიდებული იქნება გადახდის გზასა და პარტნიორ ბანკზე. ახლა რეალური გადარიცხვები ხელმისაწვდომი არ არის.",
      ],
      [
        "რომელ ქართულ ბანკში შეიძლება მიღება?",
        "ვგეგმავთ მიღებას თიბისის, საქართველოს ბანკისა და სხვა ქართული ბანკების ბარათზე ან IBAN-ზე. მიმღები თავის მონაცემებს თავად დაამატებს, მხოლოდ ერთხელ. საბოლოო პირობებს პილოტამდე გაგიზიარებთ.",
      ],
      [
        "რა თანხის გაგზავნას შევძლებ?",
        "საპილოტე დიაპაზონია 10–1,000 ევრო ერთ გადარიცხვაზე. საბოლოო პირობები და საჭირო შემოწმებები პილოტის დაწყებამდე დაზუსტდება.",
      ],
      [
        "უსაფრთხოა? ვინ მართავს თანხას?",
        "ლიცენზირებულ პარტნიორებთან ვსაუბრობთ. თანხას ლიცენზირებული პარტნიორი მართავს — OnTetri ფულს არ ინახავს. OnTetri თავად არ არის ლიცენზირებული გადარიცხვის სერვისი. ბარათის მონაცემები მხოლოდ დაცულ გადახდის გვერდზე შეგყავთ, არასოდეს მიმოწერაში.",
      ],
      [
        "რატომ ლარი და არა ევრო?",
        "თუ ოჯახს ლარი სჭირდება, ევროს მიღების შემდეგ ბანკში გადაცვლისას შესაძლოა ნაკლები ლარი მიიღოს. OnTetri-ს იდეაა თანხის ეროვნული ბანკის კურსით მიღება. თუ ოჯახს ურჩევნია, ევროს მიღებაც იგეგმება.",
      ],
      [
        "ვინ დგას OnTetri-ს უკან?",
        "OnTetri არის თბილისში შექმნილი პროექტი ქართველებისთვის, რომლებიც იტალიაში ცხოვრობენ და ოჯახს ეხმარებიან. ახლა სატესტო ეტაპზე ვართ და პილოტს ვამზადებთ.",
      ],
      [
        "რატომ არ მპასუხობს საცდელი ნომერი?",
        "დემოს ნომერი პილოტის დაწყებამდე მხოლოდ სატესტო მომხმარებლებს პასუხობს. სიაში ჩაწერით გამოგვიცხადებთ ინტერესს; პილოტის შესახებ დაგიკავშირდებით.",
      ],
    ],
  },
  en: {
    chapters: ["Home", "How it works", "Pricing", "Questions", "Pilot"],
    shorts: ["Home", "Journey", "Pricing", "FAQ", "Pilot"],
    join: "Join the pilot",
    heroAlt: "A woman on an Italian street with her phone",
    status: "Italy → Georgia · test mode",
    statement: ["Money to family.", "In one message."],
    description: ["On WhatsApp, in Georgian.", "No new app, no office, no queue."],
    demo: "Try the demo",
    heroNote: "We're preparing the pilot. The demo only replies to test users.",
    explore: "How it works",
    location: "Italy, everyday life.",
    priceEyebrow: "Pricing",
    priceTitle: ["Your money.", "Your family's money."],
    priceLead: [
      "1.5% by bank transfer, 2.5% by card, minimum €1.",
      "Official rate. Every cost shown upfront.",
    ],
    compare: "Compare with other services · €300",
    pilotTag: " · pilot",
    cost: "cost ≈",
    compareNote:
      "Public calculators, 28.11.2026. €300 to a Georgian account in lari; Wise — paid from a bank. Total cost: fee plus the rate difference from the National Bank rate. Prices change daily. OnTetri — pilot example, by bank transfer.",
    faqEyebrow: "Questions",
    faqTitle: "Good questions.",
    faqLead: "Straight answers.",
    pilotEyebrow: "OnTetri / pilot programme",
    pilotTitle: "Be among the first.",
    pilotLead: [
      "Leave your number. We'll message you about the pilot.",
      "Signing up is free and requires no payment.",
    ],
    survey: "Share your experience",
    privacy: "Privacy",
    sections: "Sections",
    nav: "Main navigation",
    faqs: [
      [
        "How much does sending cost?",
        "The pilot fee is 1.5% by bank transfer, 2.5% by card, minimum €1. For example, sending €300 by bank transfer costs a €4.50 fee, so you pay €304.50 in total; by card, €307.50. Your family receives the money at the National Bank rate, with no extra loss in the rate.",
      ],
      [
        "How long will the money take?",
        "We'll confirm the exact time before the pilot starts. It will depend on the payment method and the partner bank. Real transfers are not available yet.",
      ],
      [
        "Which Georgian banks can receive it?",
        "We plan to support receiving to a card or IBAN at TBC, Bank of Georgia and other Georgian banks. The recipient adds their own details, just once. We'll share the final terms before the pilot.",
      ],
      [
        "How much can I send?",
        "The pilot range is €10–1,000 per transfer. Final terms and any required checks will be confirmed before the pilot starts.",
      ],
      [
        "Is it safe? Who handles the money?",
        "We are in talks with licensed partners. A licensed partner handles the money — OnTetri never holds it. OnTetri itself is not a licensed transfer service. Card details are entered only on a secure payment page, never in the chat.",
      ],
      [
        "Why lari and not euros?",
        "If your family needs lari, converting euros at a bank after receiving them can mean fewer lari. OnTetri's idea is to deliver the money at the National Bank rate. Receiving euros is also planned, if your family prefers.",
      ],
      [
        "Who is behind OnTetri?",
        "OnTetri is a project created in Tbilisi for Georgians who live in Italy and support their families. We're in a test phase and preparing the pilot.",
      ],
      [
        "Why doesn't the demo number reply?",
        "Before the pilot starts, the demo number only replies to test users. Joining the list tells us you're interested; we'll contact you about the pilot.",
      ],
    ],
  },
};
const comparisons = [
  ["Western Union", "771.96", "10.9"],
  ["Ria", "788.32", "7.5"],
  ["Wise", "832.03", "2.4"],
  ["Remitly", "841.62", "2.5"],
  ["OnTetri", "852.18", "1.5"],
];

const chapters = [
  { id: "home", icon: House },
  { id: "how", icon: RouteIcon },
  { id: "calculator", icon: CalculatorIcon },
  { id: "questions", icon: CircleHelp },
  { id: "pilot", icon: UserRoundPlus },
];

function Index() {
  const t = copy[useLang()];
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const hash = useLocation({ select: (location) => location.hash });
  const navigate = useNavigate();
  const active = chapters.find((chapter) => chapter.id === hash)?.id ?? "home";
  const activeIndex = chapters.findIndex((chapter) => chapter.id === active);
  const lastChapter = useRef(active);
  const mainRef = useRef<HTMLElement>(null);
  const changeChapter = (id: string) => {
    void navigate({
      to: "/",
      hash: id === "home" ? "" : id,
      resetScroll: false,
      hashScrollIntoView: false,
    });
  };
  useEffect(() => {
    if (lastChapter.current === active) return;
    lastChapter.current = active;
    mainRef.current?.scrollTo({ top: 0, behavior: "instant" });
  }, [active]);
  const join = () => setWaitlistOpen(true);
  return (
    <Tabs
      value={active}
      onValueChange={changeChapter}
      activationMode="manual"
      className="site-page chapter-page"
    >
      <header className="site-header">
        <div className="container header-inner">
          <Brand />
          <LangSwitch />
          <Button className="cta header-cta" onClick={join}>
            {t.join} <ArrowUpRight />
          </Button>
        </div>
      </header>
      <main className="chapter-main" ref={mainRef}>
        <TabsContent value="home" forceMount className="chapter-panel">
          <section className="hero">
            <picture className="hero-picture">
              <source media="(max-width: 700px)" srcSet={mobileEveryday} />
              <img
                className="hero-photo"
                src={everyday}
                alt={t.heroAlt}
                width={1536}
                height={1024}
                fetchPriority="high"
              />
            </picture>
            <div className="container hero-inner">
              <div className="hero-copy">
                <p className="hero-status">
                  <span /> {t.status}
                </p>
                <h1>OnTetri</h1>
                <h2 className="hero-statement">
                  {t.statement[0]}
                  <br />
                  {t.statement[1]}
                </h2>
                <p className="hero-description">
                  {t.description[0]}
                  <br />
                  {t.description[1]}
                </p>
                <div className="hero-actions">
                  <Button variant="hero" className="cta" onClick={join}>
                    {t.join} <ArrowUpRight />
                  </Button>
                  <Button variant="heroLink" className="cta" asChild>
                    <a href={config.whatsapp} target="_blank" rel="noopener noreferrer">
                      <MessageCircle /> {t.demo}
                    </a>
                  </Button>
                </div>
                <p className="hero-note">{t.heroNote}</p>
              </div>
            </div>
            <Button
              variant="heroLink"
              className="hero-explore"
              onClick={() => changeChapter("how")}
            >
              {t.explore} <ArrowRight />
            </Button>
            <div className="hero-location">{t.location}</div>
          </section>
        </TabsContent>
        <TabsContent value="how" forceMount className="chapter-panel">
          <Journey />
        </TabsContent>
        <TabsContent value="calculator" forceMount className="chapter-panel">
          <section className="section calculator-section" id="calculator">
            <div className="container">
              <Reveal className="calculator-heading">
                <div>
                  <p className="eyebrow">{t.priceEyebrow}</p>
                  <h2>
                    {t.priceTitle[0]}
                    <br />
                    {t.priceTitle[1]}
                  </h2>
                </div>
                <p className="section-lead">
                  {t.priceLead[0]}
                  <br />
                  {t.priceLead[1]}
                </p>
              </Reveal>
              <Reveal>
                <Calculator />
              </Reveal>
            </div>
            {config.showComparison && (
              <div className="container comparison-area">
                <details className="comparison-disclosure">
                  <summary>
                    {t.compare} <Plus />
                  </summary>
                  <div className="comparison-table">
                    {comparisons.map(([name, receive, cost]) => (
                      <div
                        className={`comparison-row ${name === "OnTetri" ? "ours" : ""}`}
                        key={name}
                      >
                        <span>
                          {name}
                          {name === "OnTetri" && t.pilotTag}
                        </span>
                        <strong>{receive} ₾</strong>
                        <span>
                          {t.cost} {cost}%
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="comparison-footnote">{t.compareNote}</p>
                </details>
              </div>
            )}
          </section>
        </TabsContent>
        <TabsContent value="questions" forceMount className="chapter-panel">
          <section className="section container faq-layout" id="questions">
            <Reveal>
              <p className="eyebrow">{t.faqEyebrow}</p>
              <h2>{t.faqTitle}</h2>
              <p className="section-lead">{t.faqLead}</p>
            </Reveal>
            <Reveal>
              {t.faqs.map(([question, answer]) => (
                <details className="faq-item" key={question}>
                  <summary>
                    {question}
                    <Plus />
                  </summary>
                  <p>{answer}</p>
                </details>
              ))}
            </Reveal>
          </section>
        </TabsContent>
        <TabsContent value="pilot" forceMount className="chapter-panel">
          <section className="join-band">
            <Reveal className="container join-inner">
              <div>
                <p className="eyebrow">{t.pilotEyebrow}</p>
                <h2>{t.pilotTitle}</h2>
                <p className="section-lead">
                  {t.pilotLead[0]}
                  <br />
                  {t.pilotLead[1]}
                </p>
              </div>
              <div className="join-actions">
                <Button className="cta" onClick={join}>
                  {t.join} <ArrowUpRight />
                </Button>
                <a
                  className="survey-link"
                  href={config.survey}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t.survey} <ArrowUpRight />
                </a>
              </div>
            </Reveal>
          </section>
          <div className="container pilot-contact">
            <Link to="/privacy">{t.privacy}</Link>
            <a href={`mailto:${config.contactEmail}`}>{config.contactEmail}</a>
            <a href={config.facebook} target="_blank" rel="noopener noreferrer">
              Facebook <ArrowUpRight />
            </a>
          </div>
        </TabsContent>
      </main>
      <nav className="bottom-dock" aria-label={t.sections}>
        <TabsList className="chapter-nav" aria-label={t.nav} data-active={activeIndex}>
          <span className="dock-indicator" aria-hidden="true" />
          {chapters.map((chapter, position) => (
            <TabsTrigger
              key={chapter.id}
              value={chapter.id}
              className="chapter-tab"
              aria-label={t.chapters[position]}
              title={t.chapters[position]}
            >
              <chapter.icon aria-hidden="true" />
              <span>{t.shorts[position]}</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </nav>
      <Waitlist open={waitlistOpen} onOpenChange={setWaitlistOpen} />
    </Tabs>
  );
}
