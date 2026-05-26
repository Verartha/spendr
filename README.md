# Spendr — AI Invoice Radar

> Drop in your AI vendor invoices. Get a unified spend dashboard and cost-optimization recommendations, parsed by **Xiaomi MiMo V2.5**.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/Verartha/spendr)

## Why Spendr

If you ship serious AI tooling, your monthly burn is fragmented across **Anthropic + OpenAI + Cursor + Cline + GitHub Copilot + Vercel + a long tail**. Each one mails a different invoice, with a different schema, on a different day. Aggregating that into a real picture of spend is busywork — and busywork is what AI agents are for.

Spendr is the smallest possible thing that:

- Ingests an invoice (PNG, JPG, PDF, screenshot — anything readable)
- Extracts vendor, date, total USD, line-item count via **MiMo V2.5 vision**
- Aggregates everything into a single dashboard
- Generates a concrete, actionable cost-optimization recommendation via **MiMo V2.5 text**

It is the FinOps copilot for the developer who pays for too many AI subscriptions.

## Why MiMo

The architecture deliberately uses MiMo as the primary inference layer for two reasons:

1. **Vision quality** — MiMo V2.5 VL extracts structured data from invoice screenshots (including non-English receipts) at parity with frontier models, at a fraction of the cost.
2. **Text reasoning** — MiMo V2.5 produces concrete, vendor-specific FinOps recommendations because it has been heavily trained on developer-tooling context. The recommendations cite real swap candidates ("route 30% of Sonnet 4 traffic to Haiku 4.5 for classification") rather than generic platitudes.

Fallback to OpenRouter (Claude 3.5 Sonnet) is wired in for when MiMo is rate-limited or returns 5xx, so the demo stays alive in any condition. The cascade pattern is exactly the one this project is itself recommending to its users.

## Stack

- **Framework**: Next.js 16 (App Router, React 19, Turbopack)
- **Styling**: Tailwind CSS v4
- **Inference**: Xiaomi MiMo V2.5 (vision + text), OpenRouter fallback
- **Storage**: Browser `localStorage` (zero backend, zero PII handling)
- **Deploy**: Vercel-ready

## Run locally

```bash
git clone https://github.com/Verartha/spendr
cd spendr
cp .env.example .env.local
# Fill in MIMO_API_KEY (get one at https://platform.xiaomimimo.com/)
npm install
npm run dev
```

Open `http://localhost:3000`.

> **Demo mode**: if you don't set `MIMO_API_KEY`, the extractor falls back to a deterministic filename-heuristic parser. The dashboard is fully functional — useful for clicking through the UX before you wire in real keys.

## Deploy to Vercel

```bash
npm install -g vercel
vercel
```

Set environment variables in the Vercel dashboard (or via `vercel env add`):

| Variable | Required | Notes |
| --- | --- | --- |
| `MIMO_API_KEY` | yes | Primary inference key |
| `MIMO_BASE_URL` | no | Defaults to `https://platform.xiaomimimo.com/v1` |
| `MIMO_VISION_MODEL` | no | Defaults to `mimo-v2-vl` |
| `MIMO_TEXT_MODEL` | no | Defaults to `mimo-v2` |
| `OPENROUTER_API_KEY` | no | Activates fallback when MiMo errors |

## Architecture

```
Browser (localStorage)
        │
        ▼
Next.js App Router
   ├── /api/extract  ──►  MiMo V2.5 VL  ──►  JSON {vendor, date, totalUsd, …}
   │                    └── (fallback) OpenRouter / Claude 3.5 Sonnet
   │
   └── /api/insight  ──►  MiMo V2.5     ──►  JSON {headline, body, savingsUsd}
                       └── (fallback) OpenRouter / Claude 3.5 Sonnet
```

No invoice data is persisted server-side. The image bytes are sent once to the inference endpoint, then dropped. All extracted data lives in the user's browser.

## Privacy

- Invoice files are not stored — they exist in memory only for the duration of the extraction call.
- Parsed metadata lives in `localStorage` and never leaves your browser.
- No telemetry, no analytics, no cookies.

## Roadmap

- [ ] Multi-page PDF chunked extraction
- [ ] CSV / Notion export
- [ ] Cross-browser sync via signed payload to a Hermes Agent (optional)
- [ ] Scheduled "monthly digest" via webhook into Telegram / Slack
- [ ] Per-model cost analyzer (parse the line items, not just totals)

## Built with

- [Hermes Agent](https://hermes-agent.nousresearch.com/) for the orchestration layer
- [OpenClaw](https://github.com/openclaw) framework for the multi-skill agent
- [Xiaomi MiMo V2.5](https://platform.xiaomimimo.com/) for the actual intelligence

## License

MIT
