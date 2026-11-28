# Ontetri website

Static site (Vite + TypeScript, no framework). Two pages built from `docs/09-user-flow-roadmap.md`:

- `/hackathon/` — demo page (roadmap in `demo` mode, chat replay, real vs simulated, architecture)
- `/how-it-works/` — launch page (roadmap in `live` mode, amount widget, safety, FAQ)

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # outputs dist/, deployable to Vercel as a static site
```

## Where things are

- `src/data/roadmap.json` — all 10 checkpoints (titles, chat lines, popup tabs, unverified items)
- `src/roadmap.ts` — shared winding-road component, popup, coin animation, `#step-N` deep links
- `src/chat-replay.ts` — phone mockup replay on `/hackathon/`, highlights the matching pin
- `src/config.ts` — WhatsApp numbers and the example rate

## Placeholders to replace before going live

- `DEMO_WHATSAPP_NUMBER` / `LIVE_WHATSAPP_NUMBER` in `src/config.ts` (empty now)
- The 3.10 rate and "first transfer free" (marked with yellow placeholder badges)
- Waitlist form (not connected to anything)
- Footer legal name, partner disclosure, privacy policy, complaints contact
- Diaspora figure (~36,500, Tuttitalia from ISTAT) — check against ISTAT
- Georgian copy — native speaker proofread
