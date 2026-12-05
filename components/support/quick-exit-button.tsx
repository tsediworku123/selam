"use client";

import * as React from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { exitSupportSession } from "@/lib/support/actions";

export function QuickExitButton() {
  const [exiting, setExiting] = React.useState(false);

  const handleQuickExit = async () => {
    if (exiting) return;
    setExiting(true);
    try {
      await exitSupportSession();
    } finally {
      window.location.replace("/recipes");
    }
  };

  return (
    <Button
      type="button"
      variant="default"
      size="sm"
      disabled={exiting}
      onClick={handleQuickExit}
      className="h-9 gap-1.5 rounded-full bg-[#96392C] px-4 font-semibold text-white shadow-sm hover:bg-[#7d2e23]"
    >
      <LogOut className="size-3.5" aria-hidden="true" />
      <span>{exiting ? "Leaving..." : "Quick exit to recipes"}</span>
    </Button>
  );
}
