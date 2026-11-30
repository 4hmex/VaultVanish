import type { Metadata, Viewport } from "next";
import { PwaRegister } from "@/components/pwa-register";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "VaultVanish — Personal Finance", template: "%s | VaultVanish" },
  description: "A private, thoughtful view of your spending.",
  manifest: "/manifest.webmanifest",
  applicationName: "VaultVanish",
};
export const viewport: Viewport = { themeColor: "#080a0d", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><PwaRegister/>{children}</body></html>;
}
