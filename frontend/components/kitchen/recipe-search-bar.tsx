"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface RecipeSearchBarProps {
  initialQuery?: string;
  activeCategory?: string;
  placeholder?: string;
  showSuggestions?: boolean;
}

const SUGGESTED_TERMS = ["Doro wat", "Misir wat"];

export function RecipeSearchBar({
  initialQuery = "",
  activeCategory,
  placeholder = "Search by dish or ingredient",
  showSuggestions = false,
}: RecipeSearchBarProps) {
  const router = useRouter();
  const [query, setQuery] = React.useState(initialQuery);

  const navigateWithQuery = (nextQuery: string) => {
    const params = new URLSearchParams();
    const trimmed = nextQuery.trim();
    if (trimmed) {
      params.set("q", trimmed);
    }
    if (activeCategory && activeCategory !== "all") {
      params.set("category", activeCategory);
    }
    const qs = params.toString();
    router.push(qs ? `/recipes?${qs}` : "/recipes");
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    navigateWithQuery(query);
  };

  return (
    <div className="space-y-3">
      <form
        onSubmit={handleSubmit}
        role="search"
        className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#7A6F63]"
            aria-hidden="true"
          />
          <Input
            type="search"
            name="q"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            aria-label={placeholder}
            className="h-11 bg-white pl-10 text-sm"
          />
        </div>
        <Button type="submit" size="lg" className="h-11 px-6">
          Search
        </Button>
      </form>

      {showSuggestions && (
        <div className="flex flex-wrap items-center gap-3 text-xs text-[#5C5248]">
          <span>Try:</span>
          {SUGGESTED_TERMS.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => {
                setQuery(term);
                navigateWithQuery(term);
              }}
              className="cursor-pointer font-semibold text-[#6525a8] underline-offset-4 hover:text-[#0f766e] hover:underline"
            >
              {term}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

