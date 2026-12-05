import { LanguageProvider } from "@/lib/hew/i18n";

export default function HewDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <LanguageProvider>{children}</LanguageProvider>;
}
