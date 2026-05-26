"use client";

import { useEffect, useMemo, useState } from "react";
import {
  type Invoice,
  type Insight,
  loadInvoices,
  saveInvoices,
  seedSampleInvoices,
} from "../lib/storage";

type ParseResp = { ok: true; invoice: Invoice } | { ok: false; error: string };

const VENDOR_COLORS: Record<string, string> = {
  Anthropic: "from-orange-500 to-amber-600",
  OpenAI: "from-emerald-500 to-teal-600",
  Cursor: "from-violet-500 to-fuchsia-600",
  GitHub: "from-zinc-400 to-zinc-600",
  Cline: "from-sky-500 to-blue-600",
  Vercel: "from-zinc-300 to-zinc-500",
  "Xiaomi MiMo": "from-rose-500 to-red-600",
  Other: "from-zinc-500 to-zinc-700",
};

function pillColor(vendor: string) {
  return VENDOR_COLORS[vendor] || VENDOR_COLORS.Other;
}

function fmtUSD(n: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(n);
}

export default function Page() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [insight, setInsight] = useState<Insight | null>(null);
  const [insightLoading, setInsightLoading] = useState(false);

  useEffect(() => {
    const loaded = loadInvoices();
    if (loaded.length === 0) {
      const seeded = seedSampleInvoices();
      setInvoices(seeded);
      saveInvoices(seeded);
    } else {
      setInvoices(loaded);
    }
  }, []);

  const stats = useMemo(() => {
    const totalUsd = invoices.reduce((acc, inv) => acc + inv.totalUsd, 0);
    const byVendor = new Map<string, number>();
    invoices.forEach((inv) => {
      byVendor.set(inv.vendor, (byVendor.get(inv.vendor) ?? 0) + inv.totalUsd);
    });
    const sorted = [...byVendor.entries()].sort((a, b) => b[1] - a[1]);
    const monthly = new Map<string, number>();
    invoices.forEach((inv) => {
      const mo = inv.date.slice(0, 7);
      monthly.set(mo, (monthly.get(mo) ?? 0) + inv.totalUsd);
    });
    const monthSorted = [...monthly.entries()].sort((a, b) =>
      a[0].localeCompare(b[0])
    );
    const maxMonth = Math.max(...monthSorted.map(([, v]) => v), 1);
    return { totalUsd, vendorList: sorted, monthSorted, maxMonth };
  }, [invoices]);

  async function handleFile(file: File) {
    setParsing(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/extract", { method: "POST", body: fd });
      const data: ParseResp = await res.json();
      if (!data.ok) throw new Error(data.error);
      const next = [data.invoice, ...invoices];
      setInvoices(next);
      saveInvoices(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to parse");
    } finally {
      setParsing(false);
    }
  }

  async function generateInsight() {
    setInsightLoading(true);
    setInsight(null);
    try {
      const res = await fetch("/api/insight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoices }),
      });
      const data = await res.json();
      if (data.ok) setInsight(data.insight);
      else setError(data.error);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Insight failed");
    } finally {
      setInsightLoading(false);
    }
  }

  function deleteInvoice(id: string) {
    const next = invoices.filter((inv) => inv.id !== id);
    setInvoices(next);
    saveInvoices(next);
  }

  function clearAll() {
    if (!confirm("Hapus semua invoice?")) return;
    setInvoices([]);
    saveInvoices([]);
    setInsight(null);
  }

  return (
    <main className="min-h-screen px-4 py-10 sm:px-8 md:px-12 lg:px-16 max-w-7xl mx-auto">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-10">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <span className="inline-block h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
            <span className="text-xs uppercase tracking-[0.2em] text-rose-400">
              Powered by Xiaomi MiMo
            </span>
          </div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight">
            Spendr
            <span className="ml-3 text-zinc-500 font-normal text-2xl">
              · AI invoice radar
            </span>
          </h1>
          <p className="mt-2 text-zinc-400 text-sm md:text-base max-w-2xl">
            Drop in receipts from Anthropic, OpenAI, Cursor, Cline — anywhere
            you burn AI tokens. Get a unified spend dashboard + cost-saving
            recommendations, all parsed by MiMo V2.5.
          </p>
        </div>
        <a
          href="https://platform.xiaomimimo.com/"
          target="_blank"
          rel="noreferrer"
          className="text-xs text-zinc-400 hover:text-zinc-200 underline underline-offset-4"
        >
          MiMo Open Platform ↗
        </a>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <Stat label="Total tracked" value={fmtUSD(stats.totalUsd)} />
        <Stat label="Invoices" value={invoices.length.toString()} />
        <Stat
          label="Top vendor"
          value={stats.vendorList[0]?.[0] ?? "—"}
          sub={
            stats.vendorList[0]
              ? fmtUSD(stats.vendorList[0][1])
              : "Drop an invoice to start"
          }
        />
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-[2fr_3fr] gap-6 mb-8">
        <UploadCard
          parsing={parsing}
          error={error}
          onFile={handleFile}
          onClearError={() => setError(null)}
        />
        <SpendByVendorCard vendorList={stats.vendorList} total={stats.totalUsd} />
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-[3fr_2fr] gap-6 mb-8">
        <MonthlyChart data={stats.monthSorted} max={stats.maxMonth} />
        <InsightCard
          loading={insightLoading}
          insight={insight}
          onGenerate={generateInsight}
          disabled={invoices.length < 2}
        />
      </section>

      <section className="rounded-xl border border-zinc-800/60 bg-zinc-900/30 backdrop-blur">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800/60">
          <h2 className="text-sm font-semibold tracking-wider uppercase text-zinc-400">
            Invoices
          </h2>
          <button
            onClick={clearAll}
            className="text-xs text-zinc-500 hover:text-rose-400 transition"
          >
            Clear all
          </button>
        </div>
        <div className="divide-y divide-zinc-800/60">
          {invoices.length === 0 && (
            <p className="px-5 py-12 text-center text-zinc-500 text-sm">
              No invoices yet. Upload one above.
            </p>
          )}
          {invoices.map((inv) => (
            <div
              key={inv.id}
              className="px-5 py-3 grid grid-cols-[auto_1fr_auto_auto] items-center gap-3"
            >
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-gradient-to-r ${pillColor(
                  inv.vendor
                )} text-white`}
              >
                {inv.vendor}
              </span>
              <div className="min-w-0">
                <div className="text-sm font-medium truncate">
                  {inv.description}
                </div>
                <div className="text-xs text-zinc-500">
                  {inv.date} · {inv.itemsCount} item
                  {inv.itemsCount === 1 ? "" : "s"}
                </div>
              </div>
              <span className="text-sm tabular-nums">
                {fmtUSD(inv.totalUsd)}
              </span>
              <button
                onClick={() => deleteInvoice(inv.id)}
                aria-label="Delete"
                className="text-zinc-600 hover:text-rose-400 text-xs"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      </section>

      <footer className="text-center text-xs text-zinc-600 mt-12 pb-4">
        Built with Hermes Agent + OpenClaw orchestration · MiMo V2.5 backend ·{" "}
        <a
          href="https://github.com/Verartha/spendr"
          className="hover:text-zinc-300 underline underline-offset-2"
        >
          source
        </a>
      </footer>
    </main>
  );
}

function Stat({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="rounded-xl border border-zinc-800/60 bg-zinc-900/30 backdrop-blur p-5">
      <div className="text-[11px] uppercase tracking-widest text-zinc-500">
        {label}
      </div>
      <div className="mt-2 text-2xl font-semibold tabular-nums">{value}</div>
      {sub && <div className="mt-1 text-xs text-zinc-500">{sub}</div>}
    </div>
  );
}

function UploadCard({
  parsing,
  error,
  onFile,
  onClearError,
}: {
  parsing: boolean;
  error: string | null;
  onFile: (f: File) => void;
  onClearError: () => void;
}) {
  return (
    <div className="rounded-xl border border-dashed border-zinc-700 bg-zinc-900/30 p-6 flex flex-col gap-4">
      <h2 className="text-sm font-semibold tracking-wider uppercase text-zinc-400">
        Drop invoice
      </h2>
      <label
        className={`flex flex-col items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950/60 p-8 cursor-pointer transition hover:border-rose-500/40 hover:bg-zinc-900/50 ${
          parsing ? "opacity-60 pointer-events-none" : ""
        }`}
      >
        <input
          type="file"
          accept="image/*,application/pdf,.pdf,.png,.jpg,.jpeg,.webp"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onFile(f);
          }}
        />
        <span className="text-3xl mb-2">📄</span>
        <span className="text-sm">
          {parsing ? "MiMo is reading your invoice…" : "Click to upload"}
        </span>
        <span className="mt-1 text-xs text-zinc-500">
          PNG · JPG · PDF · screenshot from Anthropic / OpenAI / Cursor / etc.
        </span>
      </label>
      {error && (
        <div
          className="rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300 cursor-pointer"
          onClick={onClearError}
        >
          {error} <span className="text-rose-400/60">(click to dismiss)</span>
        </div>
      )}
      <p className="text-[11px] text-zinc-600 leading-relaxed">
        Files are not stored server-side. The image bytes are sent once to MiMo
        V2.5 for extraction, then dropped. All parsed data lives in your
        browser&apos;s localStorage.
      </p>
    </div>
  );
}

function SpendByVendorCard({
  vendorList,
  total,
}: {
  vendorList: [string, number][];
  total: number;
}) {
  return (
    <div className="rounded-xl border border-zinc-800/60 bg-zinc-900/30 backdrop-blur p-6">
      <h2 className="text-sm font-semibold tracking-wider uppercase text-zinc-400 mb-4">
        Spend by vendor
      </h2>
      {vendorList.length === 0 && (
        <p className="text-sm text-zinc-500">No data yet.</p>
      )}
      <div className="space-y-3">
        {vendorList.map(([vendor, amt]) => {
          const pct = total > 0 ? (amt / total) * 100 : 0;
          return (
            <div key={vendor}>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-zinc-300">{vendor}</span>
                <span className="text-zinc-500 tabular-nums">
                  {fmtUSD(amt)} · {pct.toFixed(0)}%
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-zinc-800/70 overflow-hidden">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${pillColor(
                    vendor
                  )}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MonthlyChart({
  data,
  max,
}: {
  data: [string, number][];
  max: number;
}) {
  return (
    <div className="rounded-xl border border-zinc-800/60 bg-zinc-900/30 backdrop-blur p-6">
      <h2 className="text-sm font-semibold tracking-wider uppercase text-zinc-400 mb-4">
        Monthly trend
      </h2>
      {data.length === 0 ? (
        <p className="text-sm text-zinc-500">No data yet.</p>
      ) : (
        <div className="flex items-end gap-3 h-44">
          {data.map(([mo, amt]) => {
            const h = (amt / max) * 100;
            return (
              <div
                key={mo}
                className="flex-1 flex flex-col items-center gap-2 min-w-0"
              >
                <span className="text-[10px] tabular-nums text-zinc-400">
                  {fmtUSD(amt)}
                </span>
                <div
                  className="w-full rounded-t bg-gradient-to-t from-rose-500/40 to-rose-500/90"
                  style={{ height: `${Math.max(h, 4)}%` }}
                />
                <span className="text-[10px] text-zinc-500">{mo}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function InsightCard({
  loading,
  insight,
  onGenerate,
  disabled,
}: {
  loading: boolean;
  insight: Insight | null;
  onGenerate: () => void;
  disabled: boolean;
}) {
  return (
    <div className="rounded-xl border border-rose-500/20 bg-gradient-to-br from-rose-500/5 to-zinc-900/30 backdrop-blur p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold tracking-wider uppercase text-rose-300">
          MiMo Insight
        </h2>
        <button
          onClick={onGenerate}
          disabled={disabled || loading}
          className="text-xs px-3 py-1 rounded-md bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          {loading ? "Thinking…" : "Generate"}
        </button>
      </div>
      {!insight && !loading && (
        <p className="text-sm text-zinc-400 leading-relaxed">
          {disabled
            ? "Add at least 2 invoices to unlock recommendations."
            : "Click Generate to get an AI-written cost-optimization analysis based on your spend pattern."}
        </p>
      )}
      {loading && (
        <div className="space-y-2 animate-pulse">
          <div className="h-3 bg-rose-500/10 rounded w-5/6" />
          <div className="h-3 bg-rose-500/10 rounded w-4/6" />
          <div className="h-3 bg-rose-500/10 rounded w-3/6" />
        </div>
      )}
      {insight && (
        <div className="space-y-3 text-sm leading-relaxed">
          <p className="text-zinc-200 font-medium">{insight.headline}</p>
          <p className="text-zinc-400">{insight.body}</p>
          {insight.savingsUsd != null && (
            <p className="text-rose-300 text-xs">
              Estimated savings: {fmtUSD(insight.savingsUsd)} / mo
            </p>
          )}
        </div>
      )}
    </div>
  );
}
