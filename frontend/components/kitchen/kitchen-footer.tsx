import { KitchenLogo } from "@/components/kitchen/kitchen-logo";
import { DiscreetTrigger } from "@/components/kitchen/discreet-trigger";

export function KitchenFooter() {
  return (
    <footer className="mt-auto bg-[#6525a8] text-[#fbfaff]">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="space-y-2.5">
          <KitchenLogo variant="footer" />
          <p className="text-sm text-[#fbfaff]/80">
            Ethiopian recipes from the home kitchen.
          </p>
        </div>

        <div className="mt-8 flex items-end justify-between border-t border-white/15 pt-6 text-xs text-[#fbfaff]/70">
          <div className="space-y-1">
            <p>© Enat’s Kitchen</p>
            <p className="text-[#fbfaff]/60">
              Made for sharing around the table.
            </p>
          </div>
          <DiscreetTrigger />
        </div>
      </div>
    </footer>
  );
}

