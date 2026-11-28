import data from "./data/roadmap.json";
import type { Checkpoint, ChatLine, Mode } from "./types";
import { icon } from "./icons";

const checkpoints = data as Checkpoint[];
const SVG_NS = "http://www.w3.org/2000/svg";
const pad = (n: number) => String(n).padStart(2, "0");

type Geometry = {
  w: number;
  h: number;
  d: string;
  points: { x: number; y: number; side: "above" | "left" | "right" }[];
  start: { x: number; y: number };
  end: { x: number; y: number };
};

// Desktop: road winds left→right, right→left, left→right across three rows.
function desktopGeometry(): Geometry {
  const rows = [200, 490, 780];
  const xs = [
    [160, 440, 720, 990],
    [910, 620, 330],
    [390, 720, 1050],
  ];
  const points = xs.flatMap((row, r) => row.map((x) => ({ x, y: rows[r], side: "above" as const })));
  const d = `M 30 ${rows[0]} H 1050 A 145 145 0 0 1 1050 ${rows[1]} H 150 A 145 145 0 0 0 150 ${rows[2]} H 1170`;
  return { w: 1200, h: 900, d, points, start: { x: 60, y: rows[0] }, end: { x: 1150, y: rows[2] } };
}

// Mobile: road runs top→bottom in an S-curve, labels alternate sides.
function mobileGeometry(): Geometry {
  const step = 172;
  const top = 96;
  const pts = checkpoints.map((_, i) => {
    const left = i % 2 === 0;
    return { x: left ? 120 : 280, y: top + i * step, side: (left ? "right" : "left") as "left" | "right" };
  });
  let d = `M ${pts[0].x} 20 L ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    d += ` C ${a.x} ${a.y + step / 2}, ${b.x} ${b.y - step / 2}, ${b.x} ${b.y}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last.x} ${last.y + 70}`;
  return { w: 400, h: last.y + 140, d, points: pts, start: { x: pts[0].x, y: 26 }, end: { x: last.x, y: last.y + 70 } };
}

export type RoadmapApi = {
  highlight(id: number | null): void;
  open(id: number, trigger?: HTMLElement | null): void;
};

export function createRoadmap(root: HTMLElement, mode: Mode): RoadmapApi {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const desktopMq = window.matchMedia("(min-width: 900px)");

  root.classList.add("rm");
  root.dataset.mode = mode;
  root.innerHTML = `
    <ul class="rm-legend" aria-label="Legend">
      <li><span class="rm-key rm-key-front"></span>You see this</li>
      <li><span class="rm-key rm-key-back"></span>Happens in the background</li>
      <li class="rm-legend-hint">Tap any stop to see what happens there</li>
    </ul>
    <div class="rm-stage"></div>
  `;
  const stage = root.querySelector<HTMLDivElement>(".rm-stage")!;

  // ---------- popup ----------
  const dialog = document.createElement("dialog");
  dialog.className = "rm-dialog";
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.setAttribute("aria-labelledby", "rm-title");
  dialog.innerHTML = `
    <div class="rm-sheet">
      <div class="rm-grab" aria-hidden="true"></div>
      <header class="rm-head">
        <span class="rm-head-num"></span>
        <div class="rm-head-text">
          <h3 id="rm-title"></h3>
          <p class="rm-head-ka" lang="ka"></p>
        </div>
        <button class="rm-close" type="button" aria-label="Close">${closeIcon}</button>
      </header>
      <div class="rm-body">
        <p class="rm-lane-tag" hidden>Happens in the background. The sender only sees a status update.</p>
        <section class="rm-chat" aria-label="Sample chat">
          <div class="rm-chat-top">
            <span class="rm-chat-title">In the chat</span>
            <div class="rm-lang" role="group" aria-label="Chat language">
              <button type="button" data-lang="ka" lang="ka">ქართული</button>
              <button type="button" data-lang="en">English</button>
            </div>
          </div>
          <div class="rm-bubbles"></div>
        </section>
        <div class="rm-tabs" role="tablist" aria-label="Details">
          <button role="tab" type="button" id="rm-tab-what" aria-controls="rm-panel" data-tab="what">What happens</button>
          <button role="tab" type="button" id="rm-tab-partner" aria-controls="rm-panel" data-tab="partner">Partner</button>
          <button role="tab" type="button" id="rm-tab-alt" aria-controls="rm-panel" data-tab="alt">Alternatives</button>
          <button role="tab" type="button" id="rm-tab-risks" aria-controls="rm-panel" data-tab="risks">Risks</button>
        </div>
        <div class="rm-panel" id="rm-panel" role="tabpanel" tabindex="0"></div>
      </div>
      <footer class="rm-foot">
        <button type="button" class="rm-prev">← Previous</button>
        <span class="rm-count"></span>
        <button type="button" class="rm-next">Next →</button>
      </footer>
    </div>
  `;
  document.body.appendChild(dialog);

  const $ = <T extends Element>(sel: string) => dialog.querySelector<T>(sel)!;
  let current = 1;
  let tab: "what" | "partner" | "alt" | "risks" = "what";
  let lang: "ka" | "en" = readLang();
  let lastTrigger: HTMLElement | null = null;

  function readLang(): "ka" | "en" {
    try {
      return localStorage.getItem("ontetri-chat-lang") === "en" ? "en" : "ka";
    } catch {
      return "ka";
    }
  }

  function renderBubble(line: ChatLine): string {
    const cls = line.from === "user" ? "out" : line.from === "bot_to_recipient" ? "in to-recipient" : "in";
    const label = line.label ? `<span class="rm-bubble-label">${line.label}</span>` : "";
    const main = lang === "ka"
      ? `<span lang="ka">${line.ka}</span>${line.ka !== line.en ? `<span class="rm-en">${line.en}</span>` : ""}`
      : `<span>${line.en}</span>`;
    const btns = line.buttons
      ? `<span class="rm-qr">${line.buttons.map((b) => `<span>${lang === "ka" ? `<span lang="ka">${b.ka}</span>` : b.en}</span>`).join("")}</span>`
      : "";
    const note = line.note ? `<span class="badge badge-placeholder">${line.note}</span>` : "";
    return `<div class="rm-bubble-row ${cls}">${label}<div class="rm-bubble">${main}</div>${btns}${note}</div>`;
  }

  function renderPanel() {
    const cp = checkpoints[current - 1];
    const p = cp.popup;
    const panel = $<HTMLDivElement>(".rm-panel");
    const list = (items: string[]) => `<ul>${items.map((t) => `<li>${t}</li>`).join("")}</ul>`;
    let html = "";
    if (tab === "what") html = `<p>${p.whatHappens}</p>`;
    if (tab === "partner") {
      const tag = mode === "demo" ? "In this demo" : "At launch";
      html = `<p><span class="badge badge-mode">${tag}</span></p><p>${p.partner[mode]}</p>`;
    }
    if (tab === "alt") html = list(p.alternatives);
    if (tab === "risks") {
      html = list(p.risks);
      if (p.unverified?.length) {
        html += `<h4 class="rm-sub">Still to check</h4><ul class="rm-unverified">${p.unverified
          .map((t) => `<li><span class="badge badge-unverified">unverified</span> ${t}</li>`)
          .join("")}</ul>`;
      }
    }
    panel.innerHTML = html;
    panel.setAttribute("aria-labelledby", `rm-tab-${tab}`);
    dialog.querySelectorAll<HTMLButtonElement>('[role="tab"]').forEach((b) => {
      const on = b.dataset.tab === tab;
      b.setAttribute("aria-selected", String(on));
      b.tabIndex = on ? 0 : -1;
    });
  }

  function renderDialog() {
    const cp = checkpoints[current - 1];
    dialog.style.setProperty("--cp", cp.color);
    $(".rm-head-num").textContent = pad(cp.id);
    $("#rm-title").textContent = cp.title.en;
    $(".rm-head-ka").textContent = cp.title.ka;
    $(".rm-lane-tag").toggleAttribute("hidden", cp.lane !== "background");
    const chat = $<HTMLElement>(".rm-chat");
    chat.hidden = cp.chat.length === 0;
    $(".rm-bubbles").innerHTML = cp.chat.map(renderBubble).join("");
    dialog.querySelectorAll<HTMLButtonElement>("[data-lang]").forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.lang === lang)),
    );
    // Risks tab shows a dot when there are unverified items.
    $("#rm-tab-risks").classList.toggle("has-flag", !!cp.popup.unverified?.length);
    $(".rm-count").textContent = `${current} of ${checkpoints.length}`;
    $<HTMLButtonElement>(".rm-prev").disabled = current === 1;
    $<HTMLButtonElement>(".rm-next").disabled = current === checkpoints.length;
    renderPanel();
  }

  function openStep(id: number, trigger?: HTMLElement | null) {
    current = Math.min(Math.max(id, 1), checkpoints.length);
    tab = "what";
    lastTrigger = trigger ?? stage.querySelector<HTMLElement>(`.rm-label[data-id="${current}"]`);
    renderDialog();
    if (!dialog.open) dialog.showModal();
    $<HTMLElement>(".rm-close").focus();
    history.replaceState(null, "", `#step-${current}`);
  }

  function go(delta: number) {
    const next = current + delta;
    if (next < 1 || next > checkpoints.length) return;
    current = next;
    tab = "what";
    lastTrigger = stage.querySelector<HTMLElement>(`.rm-label[data-id="${current}"]`);
    renderDialog();
    $(".rm-body").scrollTop = 0;
    history.replaceState(null, "", `#step-${current}`);
  }

  dialog.addEventListener("close", () => {
    history.replaceState(null, "", location.pathname + location.search);
    lastTrigger?.focus();
  });
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });
  $(".rm-close").addEventListener("click", () => dialog.close());
  $(".rm-prev").addEventListener("click", () => go(-1));
  $(".rm-next").addEventListener("click", () => go(1));
  dialog.querySelectorAll<HTMLButtonElement>("[data-lang]").forEach((b) =>
    b.addEventListener("click", () => {
      lang = b.dataset.lang === "en" ? "en" : "ka";
      try {
        localStorage.setItem("ontetri-chat-lang", lang);
      } catch {
        /* ignore */
      }
      renderDialog();
    }),
  );
  const tabs = [...dialog.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  tabs.forEach((b, i) => {
    b.addEventListener("click", () => {
      tab = b.dataset.tab as typeof tab;
      renderPanel();
    });
    b.addEventListener("keydown", (e) => {
      let j = -1;
      if (e.key === "ArrowRight") j = (i + 1) % tabs.length;
      if (e.key === "ArrowLeft") j = (i - 1 + tabs.length) % tabs.length;
      if (e.key === "Home") j = 0;
      if (e.key === "End") j = tabs.length - 1;
      if (j < 0) return;
      e.preventDefault();
      tab = tabs[j].dataset.tab as typeof tab;
      renderPanel();
      tabs[j].focus();
    });
  });

  // ---------- road ----------
  let lengths: number[] = [];
  let total = 0;
  let pathEl: SVGPathElement;
  let geo: Geometry;
  let litUpTo = 0;
  let currentHighlight: number | null = null;
  let coinLen = 0;

  function build() {
    geo = desktopMq.matches ? desktopGeometry() : mobileGeometry();
    root.classList.toggle("rm-desktop", desktopMq.matches);
    root.classList.toggle("rm-mobile", !desktopMq.matches);
    stage.style.aspectRatio = `${geo.w} / ${geo.h}`;
    const pct = (x: number, y: number) => `left:${(x / geo.w) * 100}%;top:${(y / geo.h) * 100}%`;

    stage.innerHTML = `
      <svg class="rm-svg" viewBox="0 0 ${geo.w} ${geo.h}" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path class="rm-road-side" d="${geo.d}" transform="translate(0 13)"/>
        <path class="rm-road" d="${geo.d}"/>
        <path class="rm-tunnel-side" d="${geo.d}" transform="translate(0 13)"/>
        <path class="rm-tunnel" d="${geo.d}"/>
        <path class="rm-edge" d="${geo.d}"/>
        <path class="rm-dash" d="${geo.d}"/>
        <path class="rm-trail" d="${geo.d}"/>
      </svg>
      <span class="rm-place rm-place-start" style="${pct(geo.start.x, geo.start.y)}">Italy · €</span>
      <span class="rm-place rm-place-end" style="${pct(geo.end.x, geo.end.y)}">${finishFlag}<span>Georgia · ₾</span></span>
      <span class="rm-tunnel-label">Behind the scenes</span>
      ${checkpoints
        .map((cp, i) => {
          const p = geo.points[i];
          return `
          <button type="button" class="rm-pin" data-id="${cp.id}" data-lane="${cp.lane}" tabindex="-1"
            aria-label="Stop ${cp.id}: ${cp.title.en}" style="${pct(p.x, p.y)};--cp:${cp.color}">${pad(cp.id)}</button>
          <button type="button" class="rm-label rm-side-${p.side}" data-id="${cp.id}" data-lane="${cp.lane}"
            style="${pct(p.x, p.y)};--cp:${cp.color}" aria-haspopup="dialog">
            <span class="rm-ped">${icon(cp.icon, 22)}</span>
            <span class="rm-card">
              <span class="rm-card-num">${pad(cp.id)}${cp.lane === "background" ? " · background" : ""}</span>
              <span class="rm-card-title">${cp.title.en}</span>
              <span class="rm-card-short">${cp.short.en}</span>
            </span>
          </button>`;
        })
        .join("")}
      <span class="rm-coin" aria-hidden="true"><span class="rm-coin-face">€</span></span>
    `;

    pathEl = stage.querySelector<SVGPathElement>(".rm-road")!;
    total = pathEl.getTotalLength();
    lengths = geo.points.map((p) => nearestLength(pathEl, total, p.x, p.y));

    // Darker "tunnel" section over the background steps (8 and 9).
    const from = (lengths[6] + lengths[7]) / 2;
    const to = (lengths[8] + lengths[9]) / 2;
    stage.querySelectorAll<SVGPathElement>(".rm-tunnel, .rm-tunnel-side").forEach((el) => {
      el.style.strokeDasharray = `0 ${from} ${to - from} ${total}`;
    });
    const mid = pathEl.getPointAtLength((from + to) / 2);
    const tl = stage.querySelector<HTMLElement>(".rm-tunnel-label")!;
    tl.setAttribute("style", pct(mid.x, mid.y));

    const trail = stage.querySelector<SVGPathElement>(".rm-trail")!;
    trail.style.strokeDasharray = `${total} ${total}`;

    stage.querySelectorAll<HTMLButtonElement>(".rm-pin, .rm-label").forEach((b) =>
      b.addEventListener("click", () => openStep(Number(b.dataset.id), b.classList.contains("rm-label") ? b : stage.querySelector<HTMLElement>(`.rm-label[data-id="${b.dataset.id}"]`))),
    );

    setCoin(coinLen);
    applyLit();
    applyHighlight();
  }

  function setCoin(len: number) {
    coinLen = len;
    const pt = pathEl.getPointAtLength(len);
    const coin = stage.querySelector<HTMLElement>(".rm-coin")!;
    coin.style.left = `${(pt.x / geo.w) * 100}%`;
    coin.style.top = `${(pt.y / geo.h) * 100}%`;
    const trail = stage.querySelector<SVGPathElement>(".rm-trail")!;
    trail.style.strokeDashoffset = String(total - len);
    let lit = 0;
    lengths.forEach((l, i) => {
      if (len >= l - 1) lit = i + 1;
    });
    if (lit !== litUpTo) {
      litUpTo = lit;
      applyLit();
    }
    // The coin turns from euro into lari once it passes the FX stop.
    const face = coin.querySelector<HTMLElement>(".rm-coin-face")!;
    const gel = len >= lengths[8] - 1;
    face.textContent = gel ? "₾" : "€";
    coin.classList.toggle("is-gel", gel);
  }

  function applyLit() {
    stage.querySelectorAll<HTMLElement>(".rm-pin, .rm-label").forEach((el) => {
      el.classList.toggle("is-lit", Number(el.dataset.id) <= litUpTo);
    });
  }

  function applyHighlight() {
    stage.querySelectorAll<HTMLElement>(".rm-pin, .rm-label").forEach((el) => {
      el.classList.toggle("is-current", Number(el.dataset.id) === currentHighlight);
    });
  }

  let played = false;
  function play() {
    if (played) return;
    played = true;
    if (reduceMotion.matches) {
      setCoin(total);
      return;
    }
    const duration = 7000;
    const t0 = performance.now();
    const from = coinLen;
    const tick = (now: number) => {
      const t = Math.min((now - t0) / duration, 1);
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      setCoin(from + (total - from) * eased);
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  build();
  if (reduceMotion.matches) setCoin(total);
  else setCoin(0);

  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        play();
        io.disconnect();
      }
    },
    { threshold: 0.3 },
  );
  io.observe(stage);

  desktopMq.addEventListener("change", () => {
    const ratio = total ? coinLen / total : 0;
    build();
    setCoin(ratio * total);
  });

  // #step-7 opens that popup directly.
  const fromHash = () => {
    const m = location.hash.match(/^#step-(\d+)$/);
    if (m) openStep(Number(m[1]));
  };
  window.addEventListener("hashchange", fromHash);
  fromHash();

  return {
    highlight(id) {
      currentHighlight = id;
      applyHighlight();
    },
    open: openStep,
  };
}

function nearestLength(path: SVGPathElement, total: number, x: number, y: number): number {
  let best = 0;
  let bestD = Infinity;
  const steps = 1200;
  for (let i = 0; i <= steps; i++) {
    const l = (i / steps) * total;
    const p = path.getPointAtLength(l);
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = l;
    }
  }
  return best;
}

const closeIcon =
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

const finishFlag = `<svg class="rm-flag" width="30" height="34" viewBox="0 0 30 34" aria-hidden="true">
  <path d="M3 2v31" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
  <g transform="translate(4 3)">
    ${Array.from({ length: 12 }, (_, i) => {
      const c = i % 4;
      const r = Math.floor(i / 4);
      const dark = (c + r) % 2 === 0;
      return `<rect x="${c * 6}" y="${r * 5}" width="6" height="5" fill="${dark ? "currentColor" : "#fff"}"/>`;
    }).join("")}
  </g>
</svg>`;
