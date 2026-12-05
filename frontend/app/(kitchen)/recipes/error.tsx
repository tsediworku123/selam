"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function RecipesError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[recipes] Route error:", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <Card className="flex flex-col items-center border-[#e9e3ef] bg-white px-6 py-12 text-center">
        <h2 className="font-serif text-2xl font-normal text-[#6525a8]">
          Unable to load recipes
        </h2>
        <p className="mt-2 max-w-md text-sm text-[#5C5248]">
          We had trouble loading the recipe collection right now. Please try
          again in a moment.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button onClick={reset}>Try again</Button>
          <Button asChild variant="outline">
            <Link href="/">Back to home</Link>
          </Button>
        </div>
      </Card>
    </div>
  );
}

