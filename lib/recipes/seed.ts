import type { Recipe, RecipeCategory } from "@/lib/recipes/types";

export const RECIPE_CATEGORIES: RecipeCategory[] = [
  { id: "cat-breakfast", slug: "breakfast", name: "Breakfast" },
  { id: "cat-lunch", slug: "lunch", name: "Lunch" },
  { id: "cat-dinner", slug: "dinner", name: "Dinner" },
  { id: "cat-traditional", slug: "traditional", name: "Traditional" },
];

export const HERO_IMAGE = {
  src: "/images/recipes/doro-wat.jpg",
  alt: "Doro wat served in a clay bowl with hard-boiled eggs and injera",
};

export const SEED_RECIPES: Recipe[] = [
  {
    id: "recipe-doro-wat",
    slug: "doro-wat",
    title: "Doro wat",
    category: "traditional",
    categoryLabel: "Traditional",
    dishType: "Main dish",
    shortDescription: "Berbere-braised chicken with eggs.",
    prepTimeMinutes: 90,
    servings: 4,
    imagePath: "/images/recipes/doro-wat.jpg",
    imageAlt: "Doro wat served in a clay bowl with hard-boiled eggs and injera",
    isFeatured: true,
    ingredients: [
      "2 large red onions, finely chopped",
      "3 tbsp niter kibbeh (spiced butter)",
      "2 tbsp berbere, or to taste",
      "2 garlic cloves, minced",
      "1 tsp grated fresh ginger",
      "4 bone-in chicken thighs",
      "1 cup chicken stock",
      "4 hard-boiled eggs, peeled",
      "Salt, to taste",
      "Injera, to serve",
    ],
    steps: [
      {
        title: "Cook down the onions",
        instruction:
          "Cook the onions over medium-low heat, stirring often, for 20–25 minutes until soft and deep golden.",
      },
      {
        title: "Bloom the spices",
        instruction:
          "Stir in the spiced butter, berbere, garlic and ginger. Cook for 2–3 minutes, stirring.",
      },
      {
        title: "Simmer the chicken",
        instruction:
          "Add the chicken and stock. Cover and simmer gently for 35–45 minutes, until the chicken reaches 74°C / 165°F.",
      },
      {
        title: "Finish and serve",
        instruction:
          "Add the eggs and simmer for 5 minutes. Taste for salt and serve warm with injera.",
      },
    ],
  },
  {
    id: "recipe-misir-wat",
    slug: "misir-wat",
    title: "Misir wat",
    category: "lunch",
    categoryLabel: "Lunch",
    dishType: "Stew",
    shortDescription: "Red lentils simmered with berbere.",
    prepTimeMinutes: 45,
    servings: 4,
    imagePath: "/images/recipes/misir-wat.jpg",
    imageAlt: "Misir wat spiced red lentil stew in an earthenware bowl with injera",
    isFeatured: true,
    ingredients: [
      "1 cup split red lentils, rinsed well",
      "2 medium red onions, finely chopped",
      "3 tbsp oil or niter kibbeh",
      "2 tbsp berbere, or to taste",
      "3 garlic cloves, minced",
      "1 tsp grated fresh ginger",
      "2 tbsp tomato paste",
      "3 cups water or vegetable broth",
      "Salt, to taste",
      "Injera, to serve",
    ],
    steps: [
      {
        title: "Soften the onions",
        instruction:
          "Cook the chopped onions in a dry pot over medium-low heat for 10–12 minutes until translucent and lightly browned, adding splashes of water if needed.",
      },
      {
        title: "Build the berbere base",
        instruction:
          "Add the oil or niter kibbeh, berbere, garlic, ginger and tomato paste. Stir continuously for 3–4 minutes until fragrant.",
      },
      {
        title: "Simmer the lentils",
        instruction:
          "Stir in the rinsed red lentils and water or broth. Bring to a gentle simmer, cover partially and cook for 20–25 minutes until tender and thick.",
      },
      {
        title: "Season and serve",
        instruction:
          "Season with salt to taste, let rest a few minutes to thicken further, and serve warm alongside injera.",
      },
    ],
  },
  {
    id: "recipe-chechebsa",
    slug: "chechebsa",
    title: "Chechebsa",
    category: "breakfast",
    categoryLabel: "Breakfast",
    dishType: "Breakfast",
    shortDescription: "Torn flatbread with spiced butter.",
    prepTimeMinutes: 25,
    servings: 2,
    imagePath: "/images/recipes/chechebsa.jpg",
    imageAlt: "Chechebsa torn flatbread tossed in spiced butter and berbere",
    isFeatured: true,
    ingredients: [
      "1 1/2 cups all-purpose or whole wheat flour",
      "1 cup warm water, plus more as needed",
      "1/2 tsp salt",
      "3 tbsp niter kibbeh (spiced butter)",
      "1 tbsp berbere, or to taste",
      "1 tbsp honey, optional for serving",
      "Plain yogurt, to serve alongside",
    ],
    steps: [
      {
        title: "Mix the flatbread batter",
        instruction:
          "Whisk the flour, salt and water together into a smooth, pourable batter slightly thicker than crepe batter.",
      },
      {
        title: "Cook and tear the flatbread",
        instruction:
          "Pour into a lightly oiled skillet over medium heat and cook until set and golden on both sides. Transfer to a plate and tear into bite-sized pieces while warm.",
      },
      {
        title: "Warm the spiced butter",
        instruction:
          "In the same skillet over low heat, melt the niter kibbeh and whisk in the berbere for 1 minute until glossy and aromatic.",
      },
      {
        title: "Toss and serve",
        instruction:
          "Add the torn flatbread to the skillet and toss until every piece is evenly coated. Serve warm with yogurt and an optional drizzle of honey.",
      },
    ],
  },
  {
    id: "recipe-beef-tibs",
    slug: "beef-tibs",
    title: "Beef tibs",
    category: "dinner",
    categoryLabel: "Dinner",
    dishType: "Main dish",
    shortDescription: "Seared beef, onions and green peppers.",
    prepTimeMinutes: 30,
    servings: 3,
    imagePath: "/images/recipes/beef-tibs.jpg",
    imageAlt: "Beef tibs sautéed with red onions, green peppers, and rosemary in a skillet",
    isFeatured: false,
    ingredients: [
      "500 g beef sirloin or tenderloin, cut into bite-sized cubes",
      "2 tbsp niter kibbeh or neutral oil",
      "1 large red onion, sliced",
      "2 green chili peppers or jalapenos, sliced",
      "3 garlic cloves, minced",
      "1 tsp grated fresh ginger",
      "1 sprig fresh rosemary",
      "1 tsp berbere or mitmita, optional",
      "Salt and black pepper, to taste",
      "Injera, to serve",
    ],
    steps: [
      {
        title: "Heat the skillet",
        instruction:
          "Warm a heavy cast-iron skillet over high heat until hot, then add half the oil or niter kibbeh.",
      },
      {
        title: "Sear the beef",
        instruction:
          "Season the beef with salt and black pepper and sear in a single layer for 3–4 minutes until browned on the edges. Transfer briefly to a warm plate.",
      },
      {
        title: "Sauté aromatics and peppers",
        instruction:
          "Add the remaining butter or oil with the sliced onions, garlic, ginger, rosemary and green peppers. Cook for 4–5 minutes until softened and lightly charred.",
      },
      {
        title: "Combine and serve",
        instruction:
          "Return the beef and any juices to the skillet with optional berbere, toss for 1–2 minutes over high heat, and serve sizzling with injera.",
      },
    ],
  },
];

export const DETAIL_DESCRIPTIONS: Record<string, string> = {
  "doro-wat":
    "Ethiopian chicken and egg stew with caramelized onions, fragrant berbere and a rich, slow-cooked sauce.",
  "misir-wat":
    "Hearty split red lentils simmered slowly with onions, garlic, ginger and warm berbere spice.",
  chechebsa:
    "Warm pan-cooked flatbread torn into pieces and tossed in melted niter kibbeh and berbere.",
  "beef-tibs":
    "Quick-seared cubes of beef cooked over high heat with red onions, fragrant rosemary and crisp green peppers.",
};
