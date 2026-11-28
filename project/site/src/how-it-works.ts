import "./styles.css";
import { createRoadmap } from "./roadmap";
import { icon } from "./icons";
import { DEMO_RATE_GEL_PER_EUR } from "./config";

createRoadmap(document.querySelector<HTMLElement>("#roadmap-root")!, "live");

// Safety card icons
(["shield", "card", "id", "chat"] as const).forEach((name) => {
  const el = document.querySelector<HTMLElement>(`#ic-${name}`);
  if (el) el.innerHTML = icon(name, 22);
});

// Amount widget, example rate only (placeholder until the partner quote is real).
const eur = document.querySelector<HTMLInputElement>("#eur")!;
const gel = document.querySelector<HTMLElement>("#gel")!;
document.querySelector<HTMLElement>("#rate")!.textContent = DEMO_RATE_GEL_PER_EUR.toFixed(2);
const fmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const update = () => {
  const v = Math.max(0, Math.min(Number(eur.value) || 0, 10000));
  gel.textContent = `₾${fmt.format(v * DEMO_RATE_GEL_PER_EUR)}`;
};
eur.addEventListener("input", update);
update();

// Waitlist: not connected to a backend yet.
const form = document.querySelector<HTMLFormElement>("#waitlist")!;
form.addEventListener("submit", (e) => {
  e.preventDefault();
  document.querySelector<HTMLElement>("#wl-msg")!.innerHTML =
    '<span class="badge badge-placeholder">Placeholder: not saved. The waitlist isn\'t connected yet.</span>';
});
