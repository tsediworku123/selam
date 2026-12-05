"use client"
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { RecipeCard } from "@/components/kitchen/recipe-card";
import { RecipeImage } from "@/components/kitchen/recipe-image";
import { getRecipeBySlug, getRelatedRecipes } from "@/lib/recipes/queries";

interface RecipeDetailPageProps {
  params: Promise<{ slug: string }>;
}

function RecipeDetailSkeleton() {
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
        <Skeleton className="aspect-[4/3] w-full rounded-2xl md:col-span-6" />
        <div className="space-y-4 md:col-span-6">
          <Skeleton className="h-3.5 w-36 rounded-full" />
          <Skeleton className="h-12 w-3/4 rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <div className="flex gap-2">
            <Skeleton className="h-8 w-20 rounded-lg" />
            <Skeleton className="h-8 w-24 rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  );
}

async function RecipeDetailContent({ params }: RecipeDetailPageProps) {
  const { slug } = await params;
  const { recipe, detailDescription } = await getRecipeBySlug(slug);

  if (!recipe) {
    notFound();
  }

  const related = await getRelatedRecipes(recipe.slug, 3);
  const eyebrow = recipe.dishType
    ? `${recipe.categoryLabel.toUpperCase()} / ${recipe.dishType.toUpperCase()}`
    : recipe.categoryLabel.toUpperCase();

  return (
    <div className="space-y-12">
      {/* Header / Hero */}
      <div className="grid grid-cols-1 items-center gap-7 md:grid-cols-12 md:gap-10">
        <div className="aspect-[16/11] overflow-hidden rounded-2xl border border-[#e9e3ef] bg-[#F1E8DA] md:col-span-6">
          <RecipeImage
            src={recipe.imagePath}
            alt={recipe.imageAlt}
            label={recipe.title}
          />
        </div>

        <div className="space-y-4 md:col-span-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0f766e]">
            {eyebrow}
          </p>
          <h1 className="font-serif text-4xl font-normal text-[#6525a8] sm:text-5xl">
            {recipe.title}
          </h1>
          <p className="text-sm leading-relaxed text-[#5C5248] sm:text-base">
            {detailDescription}
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <Badge variant="outline" className="px-3.5 py-1.5 text-xs font-semibold">
              {recipe.prepTimeMinutes} min
            </Badge>
            <Badge variant="outline" className="px-3.5 py-1.5 text-xs font-semibold">
              Serves {recipe.servings}
            </Badge>
          </div>
        </div>
      </div>

      {/* Ingredients + Method */}
      <div className="grid grid-cols-1 gap-8 md:grid-cols-12 md:items-start">
        <Card className="border-[#e9e3ef] bg-white p-6 md:col-span-5">
          <h2 className="font-serif text-2xl font-normal text-[#6525a8]">
            Ingredients
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#29231D]">
            {recipe.ingredients.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span
                  aria-hidden="true"
                  className="mt-2 size-1.5 shrink-0 rounded-full bg-[#29231D]"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Card>

        <section className="space-y-5 md:col-span-7">
          <h2 className="font-serif text-3xl font-normal text-[#6525a8]">
            Method
          </h2>
          <ol className="space-y-5">
            {recipe.steps.map((step, index) => (
              <li key={index} className="flex items-start gap-4">
                <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-[#DCE9E2] text-xs font-semibold text-[#6525a8]">
                  {index + 1}
                </span>
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-[#6525a8] sm:text-base">
                    {step.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#5C5248]">
                    {step.instruction}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {/* Related recipes */}
      {related.length > 0 && (
        <section className="space-y-5 border-t border-[#e9e3ef] pt-10">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0f766e]">
              Keep cooking
            </p>
            <h2 className="font-serif text-2xl font-normal text-[#6525a8] sm:text-3xl">
              Related recipes
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <RecipeCard key={item.id} recipe={item} compact />
            ))}
          </div>

          <div>
            <Button asChild variant="outline">
              <Link href="/recipes">
                <span>Browse all recipes</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}

export default function RecipeDetailPage({ params }: RecipeDetailPageProps) {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <Link
        href="/recipes"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#6525a8] transition-colors hover:text-[#0f766e]"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        <span>All recipes</span>
      </Link>

      <Suspense fallback={<RecipeDetailSkeleton />}>
        <RecipeDetailContent params={params} />
      </Suspense>
    </div>
  );
}

