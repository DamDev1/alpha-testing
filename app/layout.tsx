import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import Providers from "@/components/Providers";

const bricolageGrotesque = Bricolage_Grotesque({
  variable: "--font-heading",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FAF7F0",
};

export const metadata: Metadata = {
  title: "Phollo — Follow the best traders. Automatically.",
  description: "Copy verified MT5 traders automatically, with your own lot size and risk limits. Your money stays with your broker.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${bricolageGrotesque.variable} ${plusJakartaSans.variable} antialiased`}
    >
      <body className="min-h-[100dvh] flex flex-col bg-[#FAF7F0] text-[#111614] font-sans transition-colors">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
