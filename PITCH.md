# Spendr — Project Pitch (for Xiaomi MiMo Orbit grant)

## Problem

Anyone building AI tooling at any non-trivial scale ends up paying half a dozen vendors per month: Anthropic for Claude, OpenAI for GPT, Cursor + Cline for editors, GitHub for Copilot, Vercel for hosting, plus a long tail of one-off API providers (Replicate, Together, Groq, Fireworks). Each one sends a different invoice, on a different day, in a different format. There is no consolidated view.

This makes basic FinOps questions ("how much am I burning", "which vendor is the biggest line item", "could I move workload to a cheaper model and save 30%") into multi-hour spreadsheet exercises that never get done. So they don't get done. Spend grows unchecked.

## Solution

Spendr is a single-page web app where developers drop their AI invoices and instantly get:

1. A unified dashboard showing total spend, spend-by-vendor, and monthly trends
2. An AI-generated, actionable cost-optimization recommendation specific to their actual spend pattern

It treats invoices as the input modality (instead of API integrations or CSV exports) because every vendor produces them and developers already have them sitting in their inbox.

## Architecture

```
React frontend (Next.js 16, localStorage state)
            │
            ▼
   /api/extract  →  MiMo V2.5 VL (vision)         →  structured invoice JSON
   /api/insight  →  MiMo V2.5    (text reasoning) →  FinOps recommendation
            │
            └── OpenRouter / Claude 3.5 fallback for resilience
```

Two MiMo capabilities are used in production:

- **Vision**: extract `{vendor, date, totalUsd, itemsCount}` from invoice images / PDFs
- **Long-context text reasoning**: read the entire invoice ledger and generate one specific, vendor-aware recommendation

Inference cascade falls back to OpenRouter/Claude on MiMo error so the demo is reliable. Everything client-side lives in `localStorage` — no database, no server-side PII handling.

## Why MiMo specifically

- MiMo V2.5 VL handles the multilingual receipt OCR case that western frontier models stumble on (Asian-language vendors, mixed scripts on cross-border SaaS)
- Per-token cost makes it economical to extract every invoice instead of triaging which ones are "worth" hitting an LLM with
- Long-context text variant easily fits a year of invoice line items into a single recommendation prompt
- The product itself recommends MiMo to its users for inference cost optimization — using MiMo as the backend is the dogfood

## What I'm building toward

- v0.1 (this repo): single-tenant web app, manual upload, MiMo backend → public demo
- v0.2: connect-the-vendor automation (Gmail OAuth → auto-pull invoices), scheduled monthly digest delivered via Telegram bot
- v0.3: open-source the agent backend so teams can self-host inside their company VPC (Hermes Agent + MiMo only)

## Daily token usage projection

If onboarding ramp goes as planned: ~50 active users in month 1, each running ~5 extractions and 2 insights / week.

Per extraction (vision): ~1,500 input tokens (the image), ~200 output tokens
Per insight (text): ~3,000 input tokens (ledger), ~150 output tokens

Conservative weekly burn: 50 users × (5 × 1700 + 2 × 3150) = 740K tokens/week ≈ **3M tokens/month** in the early phase, scaling to 30M+ as the connect-vendor feature lands and pulls historical 12-month invoice archives per signup.

## Existing AI tooling stack used to build this

- **Hermes Agent** (orchestration, multi-profile config, gateway service)
- **OpenClaw** framework (priority-weighted skill router, persistent memory across sessions)
- **Claude Sonnet 4.5** (architecture decisions, hard reasoning)
- **MiMo V2.5** (this is what powers the deployed app's backend — explicit dogfood)

## Links

- Repo: https://github.com/Verartha/spendr
- Live demo: https://spendr.vercel.app *(after Vercel deploy)*
- Author: Spencer (@Verartha) — building AI ops tooling at scydao.com
