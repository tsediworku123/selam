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
      window.location.replace("/");
    }
  };

  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      disabled={exiting}
      onClick={handleQuickExit}
      className="h-9 px-4"
    >
      <LogOut className="size-3.5" aria-hidden="true" />
      <span>Quick exit</span>
    </Button>
  );
}
