import type { ReactNode } from "react";
import { KitchenHeader } from "@/components/kitchen/kitchen-header";
import { KitchenFooter } from "@/components/kitchen/kitchen-footer";

export default function KitchenLayout({ children }: { children: ReactNode }) {
  return (
    <div className="kitchen-theme flex min-h-screen flex-col">
      <KitchenHeader />
      <main className="flex-1">{children}</main>
      <KitchenFooter />
    </div>
  );
}
