import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Spendr — AI Invoice Radar",
  description:
    "Drop in your AI vendor invoices. Get a unified spend dashboard and cost-saving recommendations, powered by Xiaomi MiMo.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-zinc-950 text-zinc-100 antialiased">{children}</body>
    </html>
  );
}
