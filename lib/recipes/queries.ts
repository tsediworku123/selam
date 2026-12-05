import { createClient } from "@/lib/supabase/server";
import {
  DETAIL_DESCRIPTIONS,
  RECIPE_CATEGORIES,
  SEED_RECIPES,
} from "@/lib/recipes/seed";
import type {
  Recipe,
  RecipeCategory,
  RecipeCategorySlug,
} from "@/lib/recipes/types";

interface SupabaseRecipeRow {
  id: string;
  slug: string;
  title: string;
  category_slug: string | null;
  category_name: string | null;
  dish_type: string | null;
  short_description: string | null;
  prep_time_minutes: number | null;
  servings: number | null;
  image_url: string | null;
  image_alt: string | null;
  is_featured: boolean | null;
  ingredients: unknown;
  steps: unknown;
}

function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  );
}

function normalizeCategorySlug(value: string | null | undefined): RecipeCategorySlug {
  const normalized = (value ?? "").trim().toLowerCase();
  if (
    normalized === "breakfast" ||
    normalized === "lunch" ||
    normalized === "dinner" ||
    normalized === "traditional"
  ) {
    return normalized;
  }
  return "traditional";
}

function normalizeIngredients(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((item): item is string => typeof item === "string");
  }
  return [];
}

function normalizeSteps(
  raw: unknown
): { title: string; instruction: string }[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (
        item &&
        typeof item === "object" &&
        "title" in item &&
        "instruction" in item &&
        typeof item.title === "string" &&
        typeof item.instruction === "string"
      ) {
        return { title: item.title, instruction: item.instruction };
      }
      return null;
    })
    .filter((step): step is { title: string; instruction: string } => step !== null);
}

function mapSupabaseRecipe(row: SupabaseRecipeRow): Recipe {
  const category = normalizeCategorySlug(row.category_slug);
  const categoryLabel =
    row.category_name?.trim() ||
    category.charAt(0).toUpperCase() + category.slice(1);

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    category,
    categoryLabel,
    dishType: row.dish_type ?? undefined,
    shortDescription: row.short_description ?? "",
    prepTimeMinutes: row.prep_time_minutes ?? 30,
    servings: row.servings ?? 4,
    imagePath: row.image_url || `/images/recipes/${row.slug}.jpg`,
    imageAlt: row.image_alt || row.title,
    isFeatured: Boolean(row.is_featured),
    ingredients: normalizeIngredients(row.ingredients),
    steps: normalizeSteps(row.steps),
  };
}

function filterSeedRecipes(options?: {
  query?: string;
  category?: string;
}): Recipe[] {
  const q = options?.query?.trim().toLowerCase() ?? "";
  const category = options?.category?.trim().toLowerCase() ?? "";

  return SEED_RECIPES.filter((recipe) => {
    if (category && category !== "all" && recipe.category !== category) {
      return false;
    }

    if (!q) return true;

    const haystack = [
      recipe.title,
      recipe.categoryLabel,
      recipe.shortDescription,
      ...recipe.ingredients,
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(q);
  });
}

export async function getCategories(): Promise<RecipeCategory[]> {
  if (!isSupabaseConfigured()) {
    return RECIPE_CATEGORIES;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recipe_categories")
    .select("id, slug, name, description")
    .order("name", { ascending: true });

  if (error) {
    console.error("[recipes] Failed to fetch recipe_categories:", error);
    throw new Error("Unable to load recipe categories.");
  }

  return (data ?? []).map((row) => ({
    id: String(row.id),
    slug: normalizeCategorySlug(row.slug),
    name: String(row.name),
    description: row.description ? String(row.description) : undefined,
  }));
}

export async function getFeaturedRecipes(limit = 3): Promise<Recipe[]> {
  if (!isSupabaseConfigured()) {
    return SEED_RECIPES.filter((r) => r.isFeatured).slice(0, limit);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recipes")
    .select("*")
    .eq("is_featured", true)
    .order("title", { ascending: true })
    .limit(limit);

  if (error) {
    console.error("[recipes] Failed to fetch featured recipes:", error);
    throw new Error("Unable to load featured recipes.");
  }

  return (data ?? []).map((row) => mapSupabaseRecipe(row as SupabaseRecipeRow));
}

export async function getRecipes(options?: {
  query?: string;
  category?: string;
}): Promise<Recipe[]> {
  if (!isSupabaseConfigured()) {
    return filterSeedRecipes(options);
  }

  const supabase = await createClient();
  let queryBuilder = supabase
    .from("recipes")
    .select("*")
    .order("title", { ascending: true });

  const category = options?.category?.trim().toLowerCase();
  if (category && category !== "all") {
    queryBuilder = queryBuilder.eq("category_slug", category);
  }

  const { data, error } = await queryBuilder;

  if (error) {
    console.error("[recipes] Failed to fetch recipes:", error);
    throw new Error("Unable to load recipes.");
  }

  const mapped = (data ?? []).map((row) =>
    mapSupabaseRecipe(row as SupabaseRecipeRow)
  );
  const q = options?.query?.trim().toLowerCase() ?? "";
  if (!q) return mapped;

  return mapped.filter((recipe) => {
    const haystack = [
      recipe.title,
      recipe.categoryLabel,
      recipe.shortDescription,
      ...recipe.ingredients,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

export async function getRecipeBySlug(slug: string): Promise<{
  recipe: Recipe | null;
  detailDescription: string;
}> {
  if (!isSupabaseConfigured()) {
    const recipe = SEED_RECIPES.find((item) => item.slug === slug) ?? null;
    return {
      recipe,
      detailDescription: recipe
        ? DETAIL_DESCRIPTIONS[recipe.slug] ?? recipe.shortDescription
        : "",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recipes")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();

  if (error) {
    console.error(`[recipes] Failed to fetch recipe "${slug}":`, error);
    throw new Error("Unable to load recipe details.");
  }

  if (!data) {
    return { recipe: null, detailDescription: "" };
  }

  const recipe = mapSupabaseRecipe(data as SupabaseRecipeRow);
  return {
    recipe,
    detailDescription:
      DETAIL_DESCRIPTIONS[recipe.slug] ?? recipe.shortDescription,
  };
}

export async function getRelatedRecipes(
  currentSlug: string,
  limit = 3
): Promise<Recipe[]> {
  if (!isSupabaseConfigured()) {
    return SEED_RECIPES.filter((r) => r.slug !== currentSlug).slice(0, limit);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recipes")
    .select("*")
    .neq("slug", currentSlug)
    .limit(limit);

  if (error) {
    console.error("[recipes] Failed to fetch related recipes:", error);
    throw new Error("Unable to load related recipes.");
  }

  return (data ?? []).map((row) => mapSupabaseRecipe(row as SupabaseRecipeRow));
}
