import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Brand, Footer, LangSwitch } from "@/components/ontetri-shell";
import { useLang } from "@/lib/i18n";
import { config } from "@/lib/ontetri";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "კონფიდენციალურობა — OnTetri" },
      {
        name: "description",
        content: "როგორ აგროვებს და იცავს OnTetri საპილოტე პროგრამის მონაწილეთა მონაცემებს.",
      },
      { property: "og:title", content: "კონფიდენციალურობა — OnTetri" },
      {
        property: "og:description",
        content: "თქვენი მონაცემები გამოიყენება მხოლოდ საპილოტე პროგრამის შესახებ დასაკავშირებლად.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Privacy,
});
const copy = {
  ka: {
    home: "მთავარ გვერდზე",
    eyebrow: "თქვენი მონაცემები",
    title: "კონფიდენციალურობა",
    updated: "ბოლო განახლება: 28 ნოემბერი, 2026",
    sections: [
      [
        "ვინ ვართ",
        "OnTetri არის თბილისში შექმნილი პროექტი. ვამზადებთ ოჯახთან თანხის გაგზავნის გზას ქართულენოვანი WhatsApp მიმოწერით. პროექტი სატესტო რეჟიმშია.",
      ],
      [
        "რას ვაგროვებთ",
        "საპილოტე პროგრამის სიაში ჩაწერისას ვაგროვებთ თქვენს სახელს, WhatsApp ნომერს, ქალაქს იტალიაში, დღეს გამოყენებულ გადარიცხვის სერვისს და თვეში გასაგზავნი თანხის სავარაუდო დიაპაზონს. ვინახავთ თქვენი თანხმობისა და ჩაწერის თარიღსაც. არ გვჭირდება თქვენი ბარათის მონაცემები.",
      ],
      [
        "რისთვის ვიყენებთ",
        "თქვენს პასუხებს ვიყენებთ საპილოტე პროგრამის მოსამზადებლად და მხოლოდ ამ პროგრამის შესახებ თქვენთან დასაკავშირებლად. ჩაწერა არ ნიშნავს თანხის გადარიცხვას და არაფრის გადახდას არ მოითხოვს.",
      ],
      [
        "როგორ ვიცავთ",
        "მონაცემები დაცულ საცავში ინახება. სხვა სტუმრებს მათზე წვდომა არ აქვთ. თქვენს მონაცემებს არ ვყიდით და არ ვუზიარებთ სხვა ორგანიზაციებს მათი მიზნებისთვის. შესანახად ვიყენებთ Lovable Cloud-ის ტექნიკურ მომსახურებას. მარკეტინგულ თვალთვალს არ ვიყენებთ.",
      ],
    ],
    deleteTitle: "წაშლა და დაკავშირება",
    deleteText: "შეგიძლიათ ნებისმიერ დროს მოითხოვოთ თქვენი მონაცემების წაშლა ან შესწორება.",
    writeUs: "მოგვწერეთ:",
    linksTitle: "სხვა საიტებზე გადასვლა",
    linksText:
      "WhatsApp-ის, Facebook-ისა და გამოკითხვის ბმულები სხვა სერვისებზე გადაგიყვანთ. მათზე მათი კონფიდენციალურობის წესები მოქმედებს.",
  },
  en: {
    home: "Back to home",
    eyebrow: "Your data",
    title: "Privacy",
    updated: "Last updated: 28 November 2026",
    sections: [
      [
        "Who we are",
        "OnTetri is a project created in Tbilisi. We are preparing a way to send money to family through a Georgian-language WhatsApp conversation. The project is in test mode.",
      ],
      [
        "What we collect",
        "When you join the pilot list, we collect your name, WhatsApp number, city in Italy, the transfer service you use today and the approximate range you send each month. We also store the date of your consent and sign-up. We do not need your card details.",
      ],
      [
        "How we use it",
        "We use your answers to prepare the pilot programme and only to contact you about it. Signing up is not a money transfer and requires no payment.",
      ],
      [
        "How we protect it",
        "Data is kept in secure storage. Other visitors cannot access it. We do not sell your data or share it with other organisations for their own purposes. We use Lovable Cloud's technical service for storage. We use no marketing tracking.",
      ],
    ],
    deleteTitle: "Deletion and contact",
    deleteText: "You can ask us at any time to delete or correct your data.",
    writeUs: "Write to us:",
    linksTitle: "Links to other sites",
    linksText:
      "The WhatsApp, Facebook and survey links take you to other services. Their own privacy rules apply there.",
  },
};

function Privacy() {
  const t = copy[useLang()];
  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <Brand />
          <LangSwitch />
          <Link to="/" className="text-primary text-sm flex items-center gap-2">
            <ArrowLeft className="size-4" /> {t.home}
          </Link>
        </div>
      </header>
      <main className="container privacy-page">
        <div className="eyebrow">{t.eyebrow}</div>
        <h1>{t.title}</h1>
        <p>{t.updated}</p>
        {t.sections.map(([heading, text]) => (
          <section key={heading}>
            <h2>{heading}</h2>
            <p>{text}</p>
          </section>
        ))}
        <h2>{t.deleteTitle}</h2>
        <p>
          {t.deleteText} {t.writeUs}{" "}
          <a className="text-primary underline" href={`mailto:${config.contactEmail}`}>
            {config.contactEmail}
          </a>
          .
        </p>
        <h2>{t.linksTitle}</h2>
        <p>{t.linksText}</p>
      </main>
      <Footer />
    </>
  );
}
