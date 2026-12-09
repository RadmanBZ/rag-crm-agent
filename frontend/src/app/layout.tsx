import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "@fontsource-variable/vazirmatn";
import "./globals.css";
import { I18N_BOOT_SCRIPT } from "@/lib/i18n";
import { Providers } from "./providers";

const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "RAYZA CRM", template: "%s · RAYZA CRM" },
  description:
    "RAYZA CRM: a multilingual AI support and sales agent with cited answers, human hand-off and a built-in CRM.",
};

export const viewport: Viewport = { themeColor: "#08163a", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning className={`${jakarta.variable} h-full`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: I18N_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
