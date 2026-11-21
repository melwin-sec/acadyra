
import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "ACADYRA | Academic Intelligence for KTU Students",
  description:
    "An independent academic intelligence platform by BitGL, being designed for KTU students and starting with clearer attendance information.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className="min-h-screen antialiased">
        {children}
      </body>
    </html>
  );
}
