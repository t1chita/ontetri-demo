import "./styles.css";
import { createRoadmap } from "./roadmap";
import { createChatReplay } from "./chat-replay";
import { qrSvg } from "./qr";
import { DEMO_WHATSAPP_NUMBER, waLink } from "./config";

const link = waLink(DEMO_WHATSAPP_NUMBER);
document.querySelector<HTMLAnchorElement>("#try-demo")!.href = link;
document.querySelector<HTMLElement>("#qr")!.innerHTML = qrSvg(link);
if (!DEMO_WHATSAPP_NUMBER) document.querySelector<HTMLElement>("#number-note")!.hidden = false;

const roadmap = createRoadmap(document.querySelector<HTMLElement>("#roadmap-root")!, "demo");

createChatReplay(
  document.querySelector<HTMLElement>("#phone-chat")!,
  document.querySelector<HTMLElement>("#phone-caption")!,
  document.querySelector<HTMLButtonElement>("#phone-toggle")!,
  (step) => roadmap.highlight(step),
);
