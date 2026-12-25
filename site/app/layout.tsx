import type { Metadata, Viewport } from "next";
import { Michroma, Saira } from "next/font/google";
import type { ReactNode } from "react";
import { siteName } from "../site.ts";
import "./globals.css";

// Downloaded once when the site is built, then served from the site itself.
const michroma = Michroma({ weight: "400", subsets: ["latin"], variable: "--font-michroma" });
const saira = Saira({ subsets: ["latin"], variable: "--font-saira" });

export const metadata: Metadata = {
  title: siteName,
  description: "Change a Premier League season and watch 10,000 simulations of what happens next.",
};

export const viewport: Viewport = { themeColor: "#eaefff" }; // the strip around a phone's clock

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${michroma.variable} ${saira.variable}`}>
      <body>{children}</body>
    </html>
  );
}
