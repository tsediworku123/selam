import { RecipeGridSkeleton } from "@/components/kitchen/recipe-grid-skeleton";

export default function RecipesLoading() {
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

      <RecipeGridSkeleton count={3} />
    </div>
  );
}

