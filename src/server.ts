import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";
import { store } from "./state.js";
import { bus } from "./channels/bus.js";
import { handleIncoming, operatorAction } from "./conversation.js";
import { fetchWhatsAppMedia, markReadAndTyping, parseWebhook, reengage } from "./channels/whatsapp.js";
import { checkRate, isFirstDelivery, runInOrder, verifyMetaSignature } from "./channels/webhook-guard.js";

type RawRequest = express.Request & { rawBody?: Buffer };
import { Order, statusLabel } from "./domain/order.js";
import * as stripePay from "./payments/stripe.js";
import * as tinkPay from "./payments/tink.js";
import { statusKa } from "./copy.js";
import {
  confirmTest3ds,
  msg,
  orderByToken,
  PayError,
  payWithSavedTestCard,
  payWithTestCard,
  requote,
  verifyKyc,
} from "./payments/service.js";
import { parsePayoutDetails } from "./partners/exchange.js";
import { resumeWaitingOrders, runAfterPayment } from "./pipeline.js";
import { getEurGel } from "./rates/nbg.js";
import { getMarket } from "./rates/market.js";
import { toCents } from "./domain/money.js";
import { buildQuote, cardTotalCents } from "./domain/fees.js";
import { describeProvider } from "./agent/index.js";
import { requireAdmin } from "./auth.js";
import { inHandoff } from "./support/handoff.js";
import { handleIncomingImage } from "./support/images.js";
import { handleIncomingVoice } from "./support/voice.js";
import { chatDetail, isChatImage, listChats } from "./support/inbox.js";
import { quality } from "./support/metrics.js";
import { failureCategory, notifyPaymentFailed, simulatedFailure } from "./payments/failures.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(here, "..", "public");

export const app = express();

// Stripe webhook needs the raw body for signature checks, so it comes before express.json().
app.post("/webhooks/stripe", express.raw({ type: "application/json" }), async (req, res) => {
  if (!config.stripe.enabled) return res.sendStatus(404);
  try {
    const event = await stripePay.parseWebhook(req.body as Buffer, req.header("stripe-signature"));
    if (event.type === "payment_intent.succeeded") {
      const pi = event.data.object as { id: string };
      await stripePay.settleIntent(pi.id); // re-reads the intent from Stripe; never trusts the event body alone
    }
    if (event.type === "payment_intent.payment_failed") {
      // Tell the sender why in WhatsApp, with a link to try again. Also re-read from Stripe; the order itself is untouched.
      const pi = event.data.object as { id: string };
      const failed = await stripePay.failedIntent(pi.id);
      if (failed) await notifyPaymentFailed(failed.order, failureCategory(failed.error));
    }
    res.json({ received: true });
  } catch (err) {
    console.warn("Stripe webhook rejected:", (err as Error).message);
    res.sendStatus(400);
  }
});

// Keep the raw bytes too: Meta signs the exact body, so the WhatsApp signature check needs them.
app.use(
  express.json({
    limit: "2mb",
    verify: (req, _res, buf) => {
      (req as RawRequest).rawBody = buf;
    },
  }),
);

// Health check for the hosting platform. Public, says nothing about orders.
app.get("/healthz", (_req, res) => res.json({ ok: true }));

// The simulator and the admin screen show every chat and order, so on a public host they sit behind ADMIN_PASSWORD.
// Payment (/pay), recipient (/r), privacy and the webhooks stay public: real users and Meta/Stripe need them.
app.use(["/simulator", "/admin", "/inbox", "/quality", "/api/sim", "/api/admin", "/api/inbox", "/api/events"], requireAdmin);

// ---------- Pages ----------
app.get("/", requireAdmin, (_req, res) => res.redirect("/simulator"));
app.get("/simulator", (_req, res) => res.sendFile(path.join(publicDir, "simulator.html")));
app.get("/admin", (_req, res) => res.sendFile(path.join(publicDir, "admin.html")));
app.get("/inbox", (_req, res) => res.sendFile(path.join(publicDir, "inbox.html")));
app.get("/quality", (_req, res) => res.sendFile(path.join(publicDir, "quality.html")));
app.get("/privacy", (_req, res) => res.sendFile(path.join(publicDir, "privacy.html")));
app.get("/privacy.html", (_req, res) => res.sendFile(path.join(publicDir, "privacy.html")));
app.get("/pay/:token", (_req, res) => res.sendFile(path.join(publicDir, "pay.html")));
app.get("/r/:token", (_req, res) => res.sendFile(path.join(publicDir, "recipient.html")));
app.use("/static", express.static(publicDir));

// ---------- Chat simulator ----------
app.post("/api/sim/message", async (req, res) => {
  const { from, text, name } = req.body ?? {};
  if (typeof from !== "string" || typeof text !== "string" || !text.trim()) {
    return res.status(400).json({ error: "from and text are required" });
  }
  res.json({ ok: true });
  bus.markSimulator(from);
  handleIncoming(from, text.trim(), name).catch((e) => console.error("handleIncoming failed:", e));
});

app.get("/api/sim/history", (_req, res) => res.json(bus.lines));

// Live updates for the simulator and admin screen (Server-Sent Events).
app.get("/api/events", (req, res) => {
  res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
  res.flushHeaders();
  const send = (event: string, data: unknown) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  const onChat = (line: unknown) => send("chat", line);
  const onOrder = (id: string) => send("order", { id });
  const onReset = () => send("reset", {});
  bus.on("chat", onChat);
  bus.on("order", onOrder);
  bus.on("reset", onReset);
  const ping = setInterval(() => res.write(": ping\n\n"), 20_000);
  req.on("close", () => {
    clearInterval(ping);
    bus.off("chat", onChat);
    bus.off("order", onOrder);
    bus.off("reset", onReset);
  });
});

// ---------- Public price API (for the website calculator) ----------
// No personal data: amount in, price out. Open to any origin so the Lovable site can call it.
app.options("/api/public/quote", (_req, res) => {
  res.set({ "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET", "Access-Control-Allow-Headers": "Content-Type" }).sendStatus(204);
});
app.get("/api/public/quote", async (req, res) => {
  res.set({ "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=60" });
  const amount = Number(req.query.amount ?? 300);
  const payout = req.query.payout === "EUR" ? "EUR" : "GEL";
  const byGel = req.query.currency === "GEL" && payout === "GEL";
  if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: "amount must be a positive number" });
  const rate = await getEurGel();
  try {
    const q = buildQuote({
      ...(byGel ? { targetGelCents: toCents(amount) } : { amountCents: toCents(amount) }),
      payoutCurrency: payout,
      eurGel: rate.eurGel,
      rateSource: rate.source,
      policy: { percent: config.feePercent, minCents: toCents(config.feeMinEur) },
      ttlMinutes: config.quoteTtlMinutes,
    });
    const within = q.amountCents >= config.minTransferEur * 100 && q.amountCents <= config.maxTransferEur * 100;
    res.json({
      sendEur: q.amountCents / 100,
      feeEur: q.feeCents / 100,
      totalEur: q.totalCents / 100,
      receive: q.payoutCents / 100,
      receiveCurrency: payout,
      rate: payout === "GEL" ? rate.eurGel : null,
      rateSource: rate.source,
      feePercent: config.feePercent,
      // Bank transfer is the base price above; card adds cardExtraPercent.
      cardExtraPercent: config.cardExtraPercent,
      cardTotalEur: cardTotalCents(q, config.cardExtraPercent) / 100,
      limitsEur: { min: config.minTransferEur, max: config.maxTransferEur },
      withinLimits: within,
      whatsapp: `https://wa.me/${config.whatsapp.displayNumber}`,
    });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// ---------- Payment page (/pay/<token>) ----------
// The link carries a long one-time token, never the order id. It works for config.payLinkTtlMinutes;
// the 10-minute rate lock inside it can be refreshed from the page (requote).

async function publicPay(order: Order) {
  const sender = store.user(order.senderPhone);
  const r = store.recipients.get(order.recipientId);
  let savedCard: string | null = sender.savedCard ?? null;
  if (config.stripe.enabled) {
    savedCard = await stripePay.savedCard(sender).then((c) => (c ? `•••• ${c.last4}` : null)).catch(() => null);
  }
  return {
    status: order.status,
    statusLabel: statusKa[order.status],
    quote: order.quote,
    cardExtraPercent: config.cardExtraPercent,
    cardTotalCents: cardTotalCents(order.quote, config.cardExtraPercent),
    recipientName: r?.name,
    senderName: sender.name,
    kycVerified: !!sender.kycVerified,
    savedCard,
    linkExpiresAt: order.payLinkExpiresAt,
    mode: config.stripe.enabled ? "stripe" : "simulated",
    tink: !!(config.tink.clientId && config.tink.clientSecret),
    tinkPending: !!order.tinkPaymentRequestId,
    publishableKey: config.stripe.enabled ? config.stripe.publishableKey : undefined,
    whatsappNumber: config.whatsapp.displayNumber,
  };
}

/** Wraps a pay route: finds the order by token, turns PayErrors into JSON with a Georgian message. */
const payRoute =
  (fn: (order: Order, req: express.Request) => Promise<unknown> | unknown) => async (req: express.Request, res: express.Response) => {
    try {
      const order = orderByToken(String(req.params.token));
      const extra = await fn(order, req);
      res.json({ ...(await publicPay(order)), ...(extra && typeof extra === "object" ? extra : {}) });
    } catch (err) {
      if (err instanceof PayError) return res.status(err.status).json({ error: err.message });
      console.error("pay route failed:", err);
      res.status(500).json({ error: "დროებითი შეცდომა. სცადეთ ცოტა ხანში." });
    }
  };

/** Simulated card form: a declined test card also gets the WhatsApp notice, like a real Stripe failure. */
const withFailureNotice =
  <T>(fn: (order: Order, req: express.Request) => T) =>
  (order: Order, req: express.Request): T => {
    try {
      return fn(order, req);
    } catch (err) {
      const category = err instanceof PayError && err.status === 402 ? simulatedFailure(err.message) : null;
      if (category) notifyPaymentFailed(order, category).catch((e) => console.error("payment-failure notice failed:", e));
      throw err;
    }
  };

app.get("/api/pay/:token", payRoute(() => null));
app.post("/api/pay/:token/kyc", payRoute((o, req) => verifyKyc(o, req.body?.fullName, req.body?.hasPhoto)));
app.post("/api/pay/:token/requote", payRoute(async (o) => ({ refreshed: await requote(o) })));
app.post(
  "/api/pay/:token/saved",
  payRoute(async (o) => (config.stripe.enabled ? stripePay.payWithSavedCard(o) : (payWithSavedTestCard(o), { status: "succeeded" }))),
);
// Simulated mode only: card fields on our page, test cards, 3-D Secure with code 123456.
app.post(
  "/api/pay/:token/card",
  payRoute(
    withFailureNotice((o, req) => {
      if (config.stripe.enabled) throw new PayError(400, "ბარათით გადახდა Stripe-ის ფორმით ხდება.");
      return payWithTestCard(o, req.body ?? {});
    }),
  ),
);
app.post(
  "/api/pay/:token/3ds",
  payRoute(withFailureNotice((o, req) => confirmTest3ds(o, String(req.body?.challengeId ?? ""), String(req.body?.code ?? "")))),
);
// Stripe mode: client secret for the Payment Element, and a server-side check after the page returns.
app.post(
  "/api/pay/:token/intent",
  payRoute(async (o) => {
    if (!config.stripe.enabled) throw new PayError(400, "Stripe არ არის ჩართული.");
    return { clientSecret: await stripePay.intentForOrder(o) };
  }),
);
app.post(
  "/api/pay/:token/confirm",
  payRoute(async (o) => {
    const ids = [o.stripePaymentIntentId, o.stripeBankIntentId].filter(Boolean) as string[];
    if (!config.stripe.enabled || !ids.length) throw new PayError(400, msg.notVerified);
    for (const id of ids) if ((await stripePay.settleIntent(id)).paid) return null;
    throw new PayError(402, msg.notVerified);
  }),
);
// Tink pay by bank: returns the Tink Link URL; Tink sends the sender back to /pay/tink/callback.
app.post(
  "/api/pay/:token/tink",
  payRoute(async (o) => {
    if (!config.tink.clientId || !config.tink.clientSecret) throw new PayError(400, "ბანკით გადახდა ჯერ არ არის ჩართული.");
    return { url: await tinkPay.tinkLinkForOrder(o) };
  }),
);
app.get("/pay/tink/callback", async (req, res) => {
  const prId = String(req.query.payment_request_id ?? "");
  const state = String(req.query.state ?? "");
  try {
    const { order } = prId ? await tinkPay.settleTink(prId) : { order: null };
    const token = order?.payToken || state;
    if (!token) return res.status(400).send("Unknown payment");
    const err = req.query.error ? `?tink_error=${encodeURIComponent(String(req.query.message ?? req.query.error))}` : "";
    res.redirect(`/pay/${encodeURIComponent(token)}${err}`);
  } catch (e) {
    console.error("Tink callback failed:", e);
    res.redirect(state ? `/pay/${encodeURIComponent(state)}?tink_error=check` : "/");
  }
});
// The page also asks the server to re-check Tink while it waits.
app.post(
  "/api/pay/:token/tink/confirm",
  payRoute(async (o) => {
    if (!o.tinkPaymentRequestId) throw new PayError(400, msg.notVerified);
    const r = await tinkPay.settleTink(o.tinkPaymentRequestId);
    if (!r.paid) throw new PayError(402, msg.notVerified);
    return null;
  }),
);
// SEPA bank transfer to a virtual IBAN (Stripe mode). The page polls /confirm until the money arrives.
app.post(
  "/api/pay/:token/bank",
  payRoute(async (o) => {
    if (!config.stripe.enabled) throw new PayError(400, "საბანკო გადარიცხვა Stripe-ით მუშაობს.");
    return { bank: await stripePay.bankTransferForOrder(o) };
  }),
);
app.post(
  "/api/pay/:token/bank/simulate",
  payRoute(async (o) => {
    if (!config.stripe.enabled) throw new PayError(400, "Stripe არ არის ჩართული.");
    await stripePay.simulateIncomingTransfer(o);
    return null;
  }),
);

// ---------- Recipient adds card / IBAN ----------
app.get("/api/recipients/:token", (req, res) => {
  const r = [...store.recipients.values()].find((x) => x.inviteToken === req.params.token);
  if (!r) return res.status(404).json({ error: "Link not found" });
  const sender = store.users.get(r.ownerPhone);
  res.json({ name: r.name, senderName: sender?.name, payout: r.payout ?? null });
});

app.post("/api/recipients/:token", async (req, res) => {
  const r = [...store.recipients.values()].find((x) => x.inviteToken === req.params.token);
  if (!r) return res.status(404).json({ error: "Link not found" });
  const parsed = parsePayoutDetails(String(req.body?.details ?? ""));
  if (!parsed) return res.status(400).json({ error: "Enter a 16-digit card number or a Georgian IBAN (GE...)" });
  r.payout = parsed;
  store.save();
  res.json({ ok: true, payout: parsed });
  resumeWaitingOrders(r.id).catch((e) => console.error("resume failed:", e));
});

// ---------- Behind the scenes ----------
app.get("/api/admin/state", async (_req, res) => {
  const rate = await getEurGel();
  const orders = [...store.orders.values()]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((o) => ({
      ...o,
      statusLabel: statusLabel[o.status],
      sender: store.users.get(o.senderPhone)?.name ?? o.senderPhone,
      recipient: store.recipients.get(o.recipientId)?.name,
      balances: store.ledger.balances(o.id),
    }));
  res.json({
    settings: {
      ai: describeProvider(),
      solana: config.solanaMode,
      whatsapp: config.whatsapp.enabled ? "on" : "simulator only",
      feePercent: config.feePercent,
      rate,
      market: await getMarket(),
      payments: config.stripe.enabled ? "Stripe test mode" : "simulated card form",
    },
    orders,
    ledger: store.ledger.entries.slice(-200),
    balances: store.ledger.balances(),
    ledgerBalanced: store.ledger.isBalanced(),
  });
});

app.post("/api/admin/reset", (_req, res) => {
  store.reset();
  bus.clear();
  res.json({ ok: true });
});

// ---------- Conversation quality ----------
app.get("/api/admin/quality", (req, res) => {
  res.json(quality.report(Number(req.query.days ?? 7), store));
});

// ---------- Operator inbox ----------
app.get("/api/inbox/chats", (_req, res) => res.json({ chats: listChats(), operatorPhone: config.whatsapp.operatorPhone || null }));

const inboxPhone = (req: express.Request) => {
  const raw = String(req.params.phone ?? "");
  return /^(\+\d{8,15}|sim:[\w+.-]{1,40})$/.test(raw) ? raw : null;
};

app.get("/api/inbox/chats/:phone", (req, res) => {
  const phone = inboxPhone(req);
  const chat = phone ? chatDetail(phone) : null;
  if (!chat) return res.status(404).json({ error: "Chat not found" });
  res.json(chat);
});

/** reply: answer the customer (pauses the bot); join: take the chat over; end: hand it back to the bot. */
app.post("/api/inbox/chats/:phone/:action", async (req, res) => {
  const phone = inboxPhone(req);
  const action = String(req.params.action);
  if (!phone || !["reply", "join", "end"].includes(action)) return res.status(404).json({ error: "Chat not found" });
  const text = typeof req.body?.text === "string" ? req.body.text.trim().slice(0, 2000) : "";
  if (action === "reply" && !text) return res.status(400).json({ error: "Write a message first" });
  try {
    // Same per-person queue as the customer's own messages, so a reply and an incoming message can't race.
    const result = await runInOrder(phone, () =>
      operatorAction(action === "reply" ? { kind: "reply", to: phone, text } : { kind: action as "join" | "end", to: phone }, "inbox"),
    );
    if (!result.ok) return res.status(404).json({ error: "This number has not written to the bot yet" });
    res.json({ ok: true, delivered: result.delivered !== false, chat: chatDetail(phone) });
  } catch (err) {
    console.error("inbox action failed:", err);
    res.status(500).json({ error: "Could not send. Try again." });
  }
});

/** A customer's photo, fetched from WhatsApp on demand and never stored. Only photos that appear in a chat. */
app.get("/api/inbox/media/:id", async (req, res) => {
  const id = String(req.params.id);
  if (!config.whatsapp.token || !isChatImage(id)) return res.sendStatus(404);
  try {
    const { bytes, mime } = await fetchWhatsAppMedia(id);
    res.set({ "Content-Type": mime, "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff" }).send(bytes);
  } catch (err) {
    console.warn("[inbox] photo not available:", (err as Error).message);
    res.sendStatus(404);
  }
});

// ---------- WhatsApp Cloud API webhook ----------
app.get("/webhooks/whatsapp", (req, res) => {
  if (req.query["hub.mode"] === "subscribe" && req.query["hub.verify_token"] === config.whatsapp.verifyToken) {
    return res.status(200).send(String(req.query["hub.challenge"]));
  }
  res.sendStatus(403);
});

const WA_TEXT_ONLY =
  "ჯერჯერობით ტექსტს, ფოტოს და ხმოვან შეტყობინებას ვიგებ 🙏 ვიდეოს და სტიკერს ვერ ვხედავ.\n\nმომწერეთ, მაგალითად: „300 ევრო ანას“";
const WA_TOO_FAST = "ძალიან ბევრი შეტყობინება ერთად 🙂 ერთ წუთში ისევ მომწერეთ.";

app.post("/webhooks/whatsapp", (req, res) => {
  // Only Meta can talk to the bot: reject bodies without a valid X-Hub-Signature-256 when WHATSAPP_APP_SECRET is set.
  if (!verifyMetaSignature((req as RawRequest).rawBody, req.header("x-hub-signature-256"), config.whatsapp.appSecret)) {
    console.warn("[webhook] rejected: bad or missing X-Hub-Signature-256");
    return res.sendStatus(401);
  }
  res.sendStatus(200); // answer Meta fast; process after
  const kinds = (req.body?.entry ?? []).flatMap((e: any) => (e.changes ?? []).map((c: any) => c.field + (c.value?.messages ? ":message" : c.value?.statuses ? ":status" : "")));
  console.log(`[webhook] ${new Date().toISOString()} ${kinds.join(",") || "empty"}`);
  // Delivery receipts: log failures with Meta's reason (e.g. 131047 = outside the 24-hour window).
  for (const e of req.body?.entry ?? [])
    for (const c of e.changes ?? [])
      for (const st of c.value?.statuses ?? []) {
        if (st.status === "failed") {
          const err = st.errors?.[0];
          console.warn(`[delivery] to +${st.recipient_id} FAILED: ${err?.code} ${err?.title ?? ""} ${err?.error_data?.details ?? ""}`);
          // 131047: outside the 24-hour window. Free-form text is blocked until they write; a template is allowed.
          if (err?.code === 131047) reengage(`+${st.recipient_id}`).catch((e) => console.warn("template send failed:", e.message));
        } else console.log(`[delivery] to +${st.recipient_id}: ${st.status}`);
      }
  const names: Record<string, string> = {};
  for (const e of req.body?.entry ?? [])
    for (const c of e.changes ?? [])
      for (const ct of c.value?.contacts ?? []) names[`+${ct.wa_id}`] = ct.profile?.name;
  for (const m of parseWebhook(req.body)) {
    // Meta re-sends a message when it doesn't hear back in time; answer each message id only once.
    if (m.id && !isFirstDelivery(m.id)) {
      console.log(`[webhook] duplicate ${m.id} from ${m.from} ignored`);
      continue;
    }
    bus.markWhatsApp(m.from);
    store.user(m.from).lastWhatsAppAt = new Date().toISOString();
    store.save();
    const rate = checkRate(m.from, config.whatsapp.perMinuteLimit);
    if (rate !== "ok") {
      console.warn(`[webhook] ${m.from} over ${config.whatsapp.perMinuteLimit} messages/min, skipped`);
      if (rate === "limited") bus.send({ to: m.from, text: WA_TOO_FAST }).catch((e) => console.warn("send failed:", e.message));
      continue;
    }
    if (m.id) void markReadAndTyping(m.id);
    if (m.image) {
      const image = m.image;
      // Photos wait their turn in the same per-person queue as text, so a photo and a tap can't race.
      runInOrder(m.from, async () => {
        await bus.flushRecipientMessages(m.from);
        await handleIncomingImage(m.from, image, names[m.from]);
      }).catch((e) => console.error("handleIncomingImage failed:", e));
      continue;
    }
    if (m.audio) {
      const voice = m.audio;
      // Voice notes are transcribed and then take the same per-person queue as typed messages.
      runInOrder(m.from, async () => {
        await bus.flushRecipientMessages(m.from);
        await handleIncomingVoice(m.from, voice, names[m.from]);
      }).catch((e) => console.error("handleIncomingVoice failed:", e));
      continue;
    }
    if (!m.readable && !inHandoff(store.user(m.from))) {
      bus.send({ to: m.from, text: WA_TEXT_ONLY }).catch((e) => console.warn("send failed:", e.message));
      continue;
    }
    // One person's messages are handled one after another, so two quick taps can't race on the same draft.
    runInOrder(m.from, async () => {
      await bus.flushRecipientMessages(m.from);
      await handleIncoming(m.from, m.text, names[m.from]);
    }).catch((e) =>
      console.error("handleIncoming failed:", e),
    );
  }
});

if (process.env.NODE_ENV !== "test") {
  app.listen(config.port, () => {
    console.log(`OnTetri demo on ${config.publicUrl}`);
    console.log(`  Chat simulator:      ${config.publicUrl}/simulator`);
    console.log(`  Behind the scenes:   ${config.publicUrl}/admin`);
    console.log(`  LLM: ${describeProvider()} · Solana: ${config.solanaMode} · WhatsApp: ${config.whatsapp.enabled ? "on" : "off"}`);
  });
}
