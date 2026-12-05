"use client";

import * as React from "react";
import { UtensilsCrossed } from "lucide-react";
import { cn } from "@/lib/utils";

interface RecipeImageProps {
  src: string;
  alt: string;
  label?: string;
  className?: string;
}

/**
 * Displays a local recipe image and falls back cleanly to a warm editorial
 * placeholder whenever the image asset has not been added yet.
 */
export function RecipeImage({ src, alt, label, className }: RecipeImageProps) {
  const [hasError, setHasError] = React.useState(false);

  if (hasError || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          "flex h-full w-full flex-col items-center justify-center gap-2 bg-[#E9DEC9] px-4 text-center text-[#5C5248]",
          className
        )}
      >
        <div className="flex size-10 items-center justify-center rounded-full bg-[#fbfaff]/80 text-[#0f766e]">
          <UtensilsCrossed className="size-4.5" aria-hidden="true" />
        </div>
        <span className="font-serif text-sm text-[#29231D]/80">
          {label || alt}
        </span>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      onError={() => setHasError(true)}
      className={cn("h-full w-full object-cover", className)}
    />
  );
}

