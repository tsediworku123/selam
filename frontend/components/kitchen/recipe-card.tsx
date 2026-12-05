import Link from "next/link";
import { Clock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { RecipeImage } from "@/components/kitchen/recipe-image";
import type { Recipe } from "@/lib/recipes/types";

interface RecipeCardProps {
  recipe: Pick<
    Recipe,
    | "slug"
    | "title"
    | "categoryLabel"
    | "shortDescription"
    | "prepTimeMinutes"
    | "imagePath"
    | "imageAlt"
  >;
  compact?: boolean;
}

export function RecipeCard({ recipe, compact = false }: RecipeCardProps) {
  return (
    <Link
      href={`/recipes/${recipe.slug}`}
      className="group block h-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6525a8]"
    >
      <Card className="flex h-full flex-col overflow-hidden border-[#e9e3ef] bg-white transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-md">
        <div className="aspect-[16/11] w-full overflow-hidden bg-[#F1E8DA]">
          <RecipeImage
            src={recipe.imagePath}
            alt={recipe.imageAlt}
            label={recipe.title}
            className="transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </div>

        <div className="flex flex-1 flex-col p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0f766e]">
            {recipe.categoryLabel}
          </p>
          <h3 className="mt-1.5 font-serif text-xl font-medium text-[#6525a8] sm:text-[22px]">
            {recipe.title}
          </h3>
          {!compact && (
            <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[#5C5248]">
              {recipe.shortDescription}
            </p>
          )}
          <div className="mt-auto flex items-center gap-1.5 pt-3 text-xs font-medium text-[#5C5248]">
            <Clock className="size-3.5" aria-hidden="true" />
            <span>{recipe.prepTimeMinutes} min</span>
          </div>
        </div>
      </Card>
    </Link>
  );
}

