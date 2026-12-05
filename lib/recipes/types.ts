export type RecipeCategorySlug =
  | "breakfast"
  | "lunch"
  | "dinner"
  | "traditional";

export interface RecipeCategory {
  id: string;
  slug: RecipeCategorySlug;
  name: string;
  description?: string;
}

export interface Recipe {
  id: string;
  slug: string;
  title: string;
  category: RecipeCategorySlug;
  categoryLabel: string;
  dishType?: string;
  shortDescription: string;
  prepTimeMinutes: number;
  servings: number;
  imagePath: string;
  imageAlt: string;
  isFeatured: boolean;
  ingredients: string[];
  steps: {
    title: string;
    instruction: string;
  }[];
}
