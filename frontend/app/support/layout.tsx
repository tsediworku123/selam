import { SupportProvider } from "@/lib/support/store";
import { Team5I18nProvider } from "@/lib/team5/i18n";

export default function SupportLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SupportProvider>
      <Team5I18nProvider>{children}</Team5I18nProvider>
    </SupportProvider>
  );
}
