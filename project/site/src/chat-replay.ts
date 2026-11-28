import data from "./data/roadmap.json";
import type { Checkpoint, ChatLine } from "./types";

const checkpoints = data as Checkpoint[];

type Item = { step: number; line?: ChatLine; title?: string };

/** Auto-playing WhatsApp-style replay of the sample chat. Calls onStep(n) when it reaches step n. */
export function createChatReplay(
  chatEl: HTMLElement,
  captionEl: HTMLElement,
  toggleBtn: HTMLButtonElement,
  onStep: (step: number | null) => void,
) {
  const items: Item[] = [];
  for (const cp of checkpoints) {
    items.push({ step: cp.id, title: cp.title.en });
    for (const line of cp.chat) items.push({ step: cp.id, line });
  }

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let i = 0;
  let timer: number | undefined;
  let playing = false;
  let started = false;

  const bubble = (l: ChatLine) => {
    const cls = l.from === "user" ? "out" : l.from === "bot_to_recipient" ? "in to-recipient" : "in";
    const label = l.label ? `<span class="rm-bubble-label">${l.label}</span>` : "";
    const btns = l.buttons ? `<span class="rm-qr">${l.buttons.map((b) => `<span lang="ka">${b.ka}</span>`).join("")}</span>` : "";
    const en = l.ka !== l.en ? `<span class="rm-en">${l.en}</span>` : "";
    const note = l.note ? `<span class="badge badge-placeholder">${l.note}</span>` : "";
    return `<div class="rm-bubble-row ${cls}">${label}<div class="rm-bubble"><span lang="ka">${l.ka}</span>${en}</div>${btns}${note}</div>`;
  };

  function render(item: Item) {
    if (item.title) {
      chatEl.insertAdjacentHTML("beforeend", `<div class="phone-step">${String(item.step).padStart(2, "0")} · ${item.title}</div>`);
      captionEl.innerHTML = `Step <strong>${item.step}</strong> of 10 · ${item.title}`;
      onStep(item.step);
    } else if (item.line) {
      chatEl.insertAdjacentHTML("beforeend", bubble(item.line));
    }
    chatEl.scrollTo({ top: chatEl.scrollHeight, behavior: reduce ? "auto" : "smooth" });
  }

  function next() {
    if (i >= items.length) {
      playing = false;
      toggleBtn.textContent = "Replay";
      onStep(null);
      captionEl.innerHTML = "Done. Tap <strong>Replay</strong> to watch again.";
      return;
    }
    const item = items[i++];
    render(item);
    const delay = item.title ? 900 : item.line?.from === "user" ? 1300 : 1900;
    timer = window.setTimeout(next, delay);
  }

  function play() {
    if (i >= items.length) {
      i = 0;
      chatEl.innerHTML = "";
    }
    playing = true;
    toggleBtn.textContent = "Pause";
    next();
  }

  function pause() {
    playing = false;
    window.clearTimeout(timer);
    toggleBtn.textContent = "Play";
  }

  toggleBtn.addEventListener("click", () => (playing ? pause() : play()));

  if (reduce) {
    items.forEach(render);
    i = items.length;
    onStep(null);
    captionEl.textContent = "The whole sample chat, steps 1 to 10.";
    toggleBtn.textContent = "Replay";
    return;
  }

  const io = new IntersectionObserver((entries) => {
    const visible = entries.some((e) => e.isIntersecting);
    if (visible && !started) {
      started = true;
      play();
    } else if (!visible && playing) {
      pause();
    }
  }, { threshold: 0.4 });
  io.observe(chatEl);
}
