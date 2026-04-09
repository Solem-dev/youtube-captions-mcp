import type { Metadata } from "next";
import type { ReactNode } from "react";

import { ThemeProvider } from "@/components/ThemeProvider";

import "./globals.css";

export const metadata: Metadata = {
  title: "YT Transcript",
  description:
    "Paste a YouTube URL, read the transcript with clickable timestamps, " +
    "search it, and download it as .txt or .srt.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
