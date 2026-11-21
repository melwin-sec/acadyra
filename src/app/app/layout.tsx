import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/app/app-shell";
import { AppPreferencesProvider } from "@/components/app/app-preferences";

export const metadata: Metadata = {
  title: {
    default: "Student workspace | ACADYRA",
    template: "%s | ACADYRA",
  },
};

export default function StudentApplicationLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <AppPreferencesProvider>
      <AppShell>{children}</AppShell>
    </AppPreferencesProvider>
  );
}
