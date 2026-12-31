import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DELETION_ENABLED } from "@/lib/foundation-preview/account-deletion-intent";
import { PublicInfo, InfoSection } from "@/components/site/public-info";
import { ReceiptCheck } from "./receipt-check";
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };
export default function AccountDeletionStatus() {
  if (!DELETION_ENABLED) notFound();
  return <PublicInfo kind="contact" title="Account deletion status" intro="Check your deletion request using your private receipt. No sign-in is needed.">
    <InfoSection title="Private receipt"><ReceiptCheck /></InfoSection>
  </PublicInfo>;
}
