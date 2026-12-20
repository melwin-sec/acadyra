
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://acadyra.vercel.app"),
  title: "ACADYRA | CSE Attendance Tracker",
  description:
    "A simple, private attendance tracker for CSE students under the KTU 2024 scheme. ACADYRA is an independent product and is not affiliated with KTU.",
  applicationName: "ACADYRA",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/favicon.ico", type: "image/x-icon" },
      { url: "/icons/favicon.svg", type: "image/svg+xml", sizes: "any" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    siteName: "ACADYRA",
    title: "ACADYRA — Beyond the Classroom.",
    description: "Personal academic attendance tracking for CSE students under the KTU 2024 scheme.",
    images: [{ url: "/brand/social-preview.png", width: 1200, height: 630, alt: "ACADYRA — Beyond the Classroom." }],
  },
  twitter: {
    card: "summary_large_image",
    title: "ACADYRA — Beyond the Classroom.",
    description: "Personal academic attendance tracking for CSE students under the KTU 2024 scheme.",
    images: [{ url: "/brand/social-preview.png", alt: "ACADYRA — Beyond the Classroom." }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F9FE" },
    { media: "(prefers-color-scheme: dark)", color: "#0B1120" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("acadyra-theme")||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";}catch(e){}`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
