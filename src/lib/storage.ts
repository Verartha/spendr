export type Invoice = {
  id: string;
  vendor: string;
  description: string;
  date: string; // YYYY-MM-DD
  totalUsd: number;
  itemsCount: number;
  source?: "upload" | "sample";
  rawText?: string;
};

export type Insight = {
  headline: string;
  body: string;
  savingsUsd?: number | null;
};

const STORAGE_KEY = "spendr.invoices.v1";

export function loadInvoices(): Invoice[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as Invoice[];
  } catch {
    return [];
  }
}

export function saveInvoices(list: Invoice[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

export function seedSampleInvoices(): Invoice[] {
  return [
    {
      id: crypto.randomUUID(),
      vendor: "Anthropic",
      description: "Claude API — Sonnet 4.5 + Haiku usage",
      date: "2026-05-01",
      totalUsd: 287.42,
      itemsCount: 4,
      source: "sample",
    },
    {
      id: crypto.randomUUID(),
      vendor: "OpenAI",
      description: "GPT-4o + GPT-4o-mini API consumption",
      date: "2026-05-03",
      totalUsd: 142.18,
      itemsCount: 2,
      source: "sample",
    },
    {
      id: crypto.randomUUID(),
      vendor: "Cursor",
      description: "Cursor Pro — May subscription",
      date: "2026-05-05",
      totalUsd: 20.0,
      itemsCount: 1,
      source: "sample",
    },
    {
      id: crypto.randomUUID(),
      vendor: "Cline",
      description: "Cline Premium — May subscription",
      date: "2026-05-10",
      totalUsd: 15.0,
      itemsCount: 1,
      source: "sample",
    },
    {
      id: crypto.randomUUID(),
      vendor: "Anthropic",
      description: "Claude API — April usage spike",
      date: "2026-04-22",
      totalUsd: 412.65,
      itemsCount: 6,
      source: "sample",
    },
    {
      id: crypto.randomUUID(),
      vendor: "OpenAI",
      description: "GPT-4o + Whisper batch jobs",
      date: "2026-04-15",
      totalUsd: 98.34,
      itemsCount: 3,
      source: "sample",
    },
  ];
}
