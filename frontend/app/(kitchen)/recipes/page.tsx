import { Suspense } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CategoryFilters } from "@/components/kitchen/category-filters";
import { RecipeCard } from "@/components/kitchen/recipe-card";
import { RecipeGridSkeleton } from "@/components/kitchen/recipe-grid-skeleton";
import { RecipeSearchBar } from "@/components/kitchen/recipe-search-bar";
import { getCategories, getRecipes } from "@/lib/recipes/queries";

interface RecipesPageProps {
  searchParams: Promise<{
    q?: string | string[];
    category?: string | string[];
  }>;
}

function readSingleParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

async function RecipesCatalog({ searchParams }: RecipesPageProps) {
  const resolved = await searchParams;
  const query = readSingleParam(resolved.q);
  const category = readSingleParam(resolved.category) || "all";

  const [categories, recipes] = await Promise.all([
    getCategories(),
    getRecipes({ query, category }),
  ]);

  return (
    <div className="space-y-6">
      <RecipeSearchBar
        key={query}
        initialQuery={query}
        activeCategory={category}
        placeholder="Search by dish or ingredient"
        showSuggestions
      />

      <CategoryFilters
        categories={categories}
        activeCategory={category}
        currentQuery={query}
      />

      {recipes.length > 0 ? (
        <div className="space-y-4">
          <p className="text-xs font-medium text-[#5C5248]">
            {recipes.length} {recipes.length === 1 ? "recipe" : "recipes"}
          </p>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {recipes.map((recipe) => (
              <RecipeCard key={recipe.id} recipe={recipe} />
            ))}
          </div>
        </div>
      ) : (
        <Card className="flex flex-col items-center justify-center border-[#e9e3ef] bg-white px-6 py-14 text-center">
          <Search className="size-5 text-[#6525a8]/75" aria-hidden="true" />
          <h2 className="mt-3 font-serif text-2xl font-normal text-[#6525a8]">
            No recipes found
          </h2>
          <p className="mt-1.5 text-sm text-[#5C5248]">
            Try a different ingredient or clear your filters.
          </p>
          <Button asChild variant="outline" className="mt-5">
            <Link href="/recipes">Clear search</Link>
          </Button>
        </Card>
      )}
    </div>
  );
}

export default function RecipesPage({ searchParams }: RecipesPageProps) {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <div className="space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0f766e]">
          The recipe box
        </p>
        <h1 className="font-serif text-4xl font-normal text-[#6525a8] sm:text-5xl">
          Find a recipe
        </h1>
        <p className="text-sm text-[#5C5248] sm:text-base">
          Browse familiar favorites or find something new to cook.
        </p>
      </div>

      <Suspense fallback={<RecipeGridSkeleton count={3} />}>
        <RecipesCatalog searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

