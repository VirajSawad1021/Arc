import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import AuthRefresh from "@/components/AuthRefresh";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "ARC — Multi-Agent Academic Platform",
  description: "AI-powered platform where specialized agents autonomously manage every dimension of student academic life.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      {/* Inline script: applies dark theme BEFORE first paint to prevent FOUC */}
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('arc_theme');if(t==='dark')document.documentElement.setAttribute('data-theme','dark');}catch(e){}})();`,
          }}
        />
      </head>
      <body className={`${inter.variable} antialiased`}>
        <AuthRefresh />
        {children}
      </body>
    </html>
  );
}
