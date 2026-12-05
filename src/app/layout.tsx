import type { Metadata, Viewport } from "next";
import { Caveat, Cormorant_Garamond, Inter, VT323 } from "next/font/google";
import "./globals.css";

const serif = Cormorant_Garamond({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500"],
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

const sans = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-sans",
  display: "swap",
});

/** Handwriting for the notes on the backs of the photo wall's Polaroids. */
const hand = Caveat({
  subsets: ["latin", "latin-ext"],
  variable: "--font-hand",
  display: "swap",
  fallback: ["Segoe Script", "Bradley Hand", "cursive"],
});

/** The little computer's pixel lettering. */
const pixel = VT323({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-pixel",
  display: "swap",
  fallback: ["Courier New", "monospace"],
});

export const metadata: Metadata = {
  title: "A room, opened for you",
  description: "An intimate, interactive 3D room.",
};

export const viewport: Viewport = {
  themeColor: "#0a0f1d",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable} ${hand.variable} ${pixel.variable}`}>
      <body>{children}</body>
    </html>
  );
}
