import { NextResponse } from "next/server";

export const runtime = "nodejs";

const MIMO_BASE = process.env.MIMO_BASE_URL ?? "https://platform.xiaomimimo.com/v1";
const MIMO_KEY = process.env.MIMO_API_KEY;
const MIMO_TEXT_MODEL = process.env.MIMO_TEXT_MODEL ?? "mimo-v2";
const OPENROUTER_KEY = process.env.OPENROUTER_API_KEY;

type Invoice = {
  vendor: string;
  description: string;
  date: string;
  totalUsd: number;
  itemsCount: number;
};

const SYS = `You are a senior FinOps analyst specialized in AI tooling spend.
Given a list of invoices across AI vendors (Anthropic, OpenAI, Cursor, Cline, etc.), produce ONE concrete, actionable cost-optimization recommendation.

Constraints:
- Be specific. Cite vendors by name and reference the actual amounts.
- Suggest concrete swaps (e.g. "route 60% of Sonnet 4 traffic to Haiku 4.5 for classification tasks") — not vague advice.
- If a clear MiMo (Xiaomi) win exists, recommend it (Xiaomi MiMo V2.5 series often beats Sonnet on long-context Chinese/Asian-lang code at ~1/10 cost).
- Total response < 90 words for "body".

Respond as strict JSON:
{
  "headline": "1-line punchy summary, max 70 chars",
  "body": "2-3 sentence detailed reasoning",
  "savingsUsd": number_or_null  // estimated monthly savings if recommendation followed
}`;

async function callMimo(prompt: string) {
  if (!MIMO_KEY) throw new Error("MIMO_API_KEY not set");
  const res = await fetch(`${MIMO_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${MIMO_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MIMO_TEXT_MODEL,
      messages: [
        { role: "system", content: SYS },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.4,
    }),
  });
  if (!res.ok) throw new Error(`MiMo ${res.status}: ${await res.text()}`);
  const d = await res.json();
  return d.choices?.[0]?.message?.content ?? "{}";
}

async function callOpenRouter(prompt: string) {
  if (!OPENROUTER_KEY) throw new Error("OPENROUTER_API_KEY not set");
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENROUTER_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "anthropic/claude-3.5-sonnet",
      messages: [
        { role: "system", content: SYS },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.4,
    }),
  });
  if (!res.ok) throw new Error(`OpenRouter ${res.status}: ${await res.text()}`);
  const d = await res.json();
  return d.choices?.[0]?.message?.content ?? "{}";
}

function offlineInsight(invoices: Invoice[]) {
  const byVendor = new Map<string, number>();
  invoices.forEach((i) => byVendor.set(i.vendor, (byVendor.get(i.vendor) ?? 0) + i.totalUsd));
  const sorted = [...byVendor.entries()].sort((a, b) => b[1] - a[1]);
  const total = invoices.reduce((s, i) => s + i.totalUsd, 0);
  if (sorted.length === 0) {
    return {
      headline: "Add invoices to unlock recommendations",
      body: "Drop in your bills from Anthropic, OpenAI, Cursor, etc. Spendr aggregates them and the MiMo backend writes a personalized FinOps recommendation.",
      savingsUsd: null,
    };
  }
  const [topVendor, topAmt] = sorted[0];
  const savings = Math.round(topAmt * 0.35);
  return {
    headline: `${topVendor} dominates your AI spend (${Math.round((topAmt / total) * 100)}%)`,
    body: `You spent ${topVendor} ${formatUSD(topAmt)} this period — ${Math.round((topAmt / total) * 100)}% of total ${formatUSD(total)}. Routing 30-40% of routine tasks (classification, simple edits, summarization) to Xiaomi MiMo V2.5 or a smaller tier would preserve quality while cutting roughly ${formatUSD(savings)}/mo. Configure as a fallback in your Hermes / OpenClaw cascade.`,
    savingsUsd: savings,
  };
}

function formatUSD(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const invoices = body.invoices as Invoice[] | undefined;
    if (!Array.isArray(invoices)) {
      return NextResponse.json({ ok: false, error: "invoices array required" }, { status: 400 });
    }

    const summary = invoices
      .map(
        (i) =>
          `- ${i.date} ${i.vendor}: $${i.totalUsd.toFixed(2)} (${i.itemsCount} item, ${i.description})`
      )
      .join("\n");

    const userPrompt = `Invoice ledger (${invoices.length} entries):\n${summary}\n\nWrite the recommendation now.`;

    let content = "";
    if (MIMO_KEY) {
      try {
        content = await callMimo(userPrompt);
      } catch (e) {
        console.error("MiMo insight failed:", e);
        if (OPENROUTER_KEY) content = await callOpenRouter(userPrompt);
        else throw e;
      }
    } else if (OPENROUTER_KEY) {
      content = await callOpenRouter(userPrompt);
    } else {
      // No API keys at all → deterministic offline insight
      return NextResponse.json({ ok: true, insight: offlineInsight(invoices) });
    }

    const parsed = JSON.parse(content);
    return NextResponse.json({
      ok: true,
      insight: {
        headline: String(parsed.headline ?? "Recommendation"),
        body: String(parsed.body ?? ""),
        savingsUsd: parsed.savingsUsd == null ? null : Number(parsed.savingsUsd),
      },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Insight failed";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
