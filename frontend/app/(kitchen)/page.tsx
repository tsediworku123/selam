import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, Moon, Soup, Sparkles, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RecipeCard } from "@/components/kitchen/recipe-card";
import { RecipeGridSkeleton } from "@/components/kitchen/recipe-grid-skeleton";
import { RecipeImage } from "@/components/kitchen/recipe-image";
import { RecipeSearchBar } from "@/components/kitchen/recipe-search-bar";
import { getFeaturedRecipes } from "@/lib/recipes/queries";
import { HERO_IMAGE } from "@/lib/recipes/seed";
import type { RecipeCategorySlug } from "@/lib/recipes/types";

const CATEGORY_CARDS: {
  slug: RecipeCategorySlug;
  name: string;
  Icon: typeof Sun;
}[] = [
  { slug: "breakfast", name: "Breakfast", Icon: Sun },
  { slug: "lunch", name: "Lunch", Icon: Soup },
  { slug: "dinner", name: "Dinner", Icon: Moon },
  { slug: "traditional", name: "Traditional", Icon: Sparkles },
];

async function FeaturedRecipesGrid() {
  const featured = await getFeaturedRecipes(3);

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {featured.map((recipe) => (
        <RecipeCard key={recipe.id} recipe={recipe} />
      ))}
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="mx-auto max-w-5xl space-y-12 px-4 py-8 sm:space-y-14 sm:px-6 sm:py-10">
      {/* Hero section */}
      <section className="overflow-hidden rounded-3xl border border-[#e9e3ef] bg-[#F1E8DA]">
        <div className="grid grid-cols-1 md:grid-cols-12">
          <div className="flex flex-col justify-center space-y-5 p-7 sm:p-10 md:col-span-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0f766e]">
              From the Ethiopian home kitchen
            </p>
            <h1 className="font-serif text-4xl font-normal leading-[1.08] tracking-tight text-[#6525a8] sm:text-5xl">
              A little taste of home.
            </h1>
            <p className="text-sm leading-relaxed text-[#5C5248] sm:text-base">
              From slow-simmered wats to quick breakfasts, find the dishes we
              cook, share and come back to.
            </p>
            <div className="pt-1">
              <Button asChild size="lg">
                <Link href="/recipes">
                  <span>Browse recipes</span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>

          <div className="relative min-h-[240px] sm:min-h-[300px] md:col-span-7 md:min-h-[360px]">
            <RecipeImage
              src={HERO_IMAGE.src}
              alt={HERO_IMAGE.alt}
              label="Ethiopian home platter"
            />
          </div>
        </div>
      </section>

      {/* Search bar */}
      <section aria-label="Search recipes">
        <RecipeSearchBar placeholder="Search Ethiopian recipes" />
      </section>

      {/* Browse by category */}
      <section className="space-y-4">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0f766e]">
            The recipe box
          </p>
          <h2 className="font-serif text-2xl font-normal text-[#6525a8] sm:text-3xl">
            Browse by category
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {CATEGORY_CARDS.map(({ slug, name, Icon }) => (
            <Link
              key={slug}
              href={`/recipes?category=${slug}`}
              className="group flex items-center justify-between rounded-xl border border-[#e9e3ef] bg-white px-4 py-3.5 text-sm font-medium text-[#29231D] transition-colors hover:border-[#6525a8]/40 hover:bg-[#F1E8DA]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6525a8]"
            >
              <span className="inline-flex items-center gap-2.5">
                <Icon
                  className="size-4 text-[#0f766e] transition-transform group-hover:scale-105"
                  aria-hidden="true"
                />
                <span>{name}</span>
              </span>
              <ArrowRight
                className="hidden size-3.5 text-[#7A6F63] transition-transform group-hover:translate-x-0.5 sm:block"
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>
      </section>

      {/* Featured recipes */}
      <section className="space-y-5">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0f766e]">
            Enat’s picks
          </p>
          <h2 className="font-serif text-2xl font-normal text-[#6525a8] sm:text-3xl">
            On the table
          </h2>
          <p className="text-sm text-[#5C5248]">
            A few favorites to start with.
          </p>
        </div>

        <Suspense fallback={<RecipeGridSkeleton count={3} />}>
          <FeaturedRecipesGrid />
        </Suspense>

        <div className="pt-1">
          <Button asChild variant="outline" size="default">
            <Link href="/recipes">
              <span>See all recipes</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
}

