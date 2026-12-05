import Link from "next/link";
import { cn } from "@/lib/utils";
import type { RecipeCategory } from "@/lib/recipes/types";

interface CategoryFiltersProps {
  categories: RecipeCategory[];
  activeCategory?: string;
  currentQuery?: string;
}

function buildCategoryHref(slug: string, currentQuery?: string): string {
  const params = new URLSearchParams();
  if (currentQuery?.trim()) {
    params.set("q", currentQuery.trim());
  }
  if (slug !== "all") {
    params.set("category", slug);
  }
  const qs = params.toString();
  return qs ? `/recipes?${qs}` : "/recipes";
}

export function CategoryFilters({
  categories,
  activeCategory = "all",
  currentQuery,
}: CategoryFiltersProps) {
  const normalizedActive = activeCategory.toLowerCase() || "all";

  const items = [
    { slug: "all", name: "All recipes" },
    ...categories.map((cat) => ({ slug: cat.slug, name: cat.name })),
  ];

  return (
    <div
      className="flex flex-wrap items-center gap-2.5"
      role="navigation"
      aria-label="Filter recipes by category"
    >
      {items.map((item) => {
        const isActive = normalizedActive === item.slug;
        return (
          <Link
            key={item.slug}
            href={buildCategoryHref(item.slug, currentQuery)}
            className={cn(
              "inline-flex h-9 items-center rounded-lg border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6525a8]",
              isActive
                ? "border-[#6525a8] bg-[#6525a8] text-[#fbfaff]"
                : "border-[#D8CCBA] bg-white text-[#29231D] hover:bg-[#F1E8DA]"
            )}
          >
            {item.name}
          </Link>
        );
      })}
    </div>
  );
}

