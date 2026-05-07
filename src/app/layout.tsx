import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tele2 Butiker",
  description: "Hitta din närmaste Tele2-butik.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="sv" className="h-full antialiased">
      <body className="min-h-full bg-zinc-50 text-zinc-900">{children}</body>
    </html>
  );
}
