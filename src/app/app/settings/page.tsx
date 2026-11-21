import type { Metadata } from "next";
import { SettingsPage as SettingsWorkspace } from "@/components/app/settings/settings-page";

export const metadata: Metadata = {
  title: "Settings",
};

export default function SettingsRoute() {
  return <SettingsWorkspace />;
}
