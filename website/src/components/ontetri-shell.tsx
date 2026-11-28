import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { config } from "@/lib/ontetri";
import { setLang, useLang } from "@/lib/i18n";
import logo from "@/assets/ontetri-logo.png.asset.json";

export function Brand() {
  return (
    <Link to="/" className="brand">
      <img src={logo.url} alt="" width={34} height={34} className="size-8 rounded-md" />
      OnTetri
    </Link>
  );
}
export function LangSwitch() {
  const lang = useLang();
  return (
    <div className="lang-switch" role="group" aria-label={lang === "en" ? "Language" : "ენა"}>
      {(["ka", "en"] as const).map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={lang === code}
          aria-label={code === "ka" ? "ქართული" : "English"}
          onClick={() => setLang(code)}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
export function Footer() {
  const en = useLang() === "en";
  return (
    <footer className="footer container">
      <div className="footer-top">
        <Brand />
        <div className="footer-links">
          <Link to="/privacy">{en ? "Privacy" : "კონფიდენციალურობა"}</Link>
          <a href={config.facebook} target="_blank" rel="noopener noreferrer">
            Facebook <ArrowUpRight className="inline size-3" />
          </a>
          {config.contactEmail && (
            <a href={`mailto:${config.contactEmail}`}>{config.contactEmail}</a>
          )}
        </div>
      </div>
      <div className="footer-bottom">
        <span>© 2026 OnTetri · {en ? "Tbilisi, Georgia" : "თბილისი, საქართველო"}</span>
        <span>
          {en
            ? "Test mode. Prices and terms may change."
            : "სატესტო რეჟიმი. ფასები და პირობები შეიძლება შეიცვალოს."}
        </span>
      </div>
    </footer>
  );
}
