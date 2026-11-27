import type { Metadata } from "next";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { AppShell } from "@/components/app/app-shell";
import { AppPreferencesProvider } from "@/components/app/app-preferences";
import { requireStudentAccount } from "@/lib/auth/dal";

export const metadata: Metadata = {
  title: {
    default: "Student workspace | ACADYRA",
    template: "%s | ACADYRA",
  },
};

async function AuthenticatedStudentWorkspace({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  await connection();
  const account = await requireStudentAccount();

  return (
    <AppPreferencesProvider>
      <AppShell accountEmail={account.email} accountName={account.name}>
        {children}
      </AppShell>
    </AppPreferencesProvider>
  );
}

export default function StudentApplicationLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-7xl px-4 py-8 text-sm text-muted">
          Loading your workspace…
        </main>
      }
    >
      <AuthenticatedStudentWorkspace>{children}</AuthenticatedStudentWorkspace>
    </Suspense>
  );
}
