import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function RecipeNotFound() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <Card className="flex flex-col items-center border-[#e9e3ef] bg-white px-6 py-14 text-center">
        <h1 className="font-serif text-3xl font-normal text-[#6525a8]">
          Recipe not found
        </h1>
        <p className="mt-2 max-w-md text-sm text-[#5C5248]">
          We couldn’t find that dish in the recipe box. Browse all recipes to
          explore what’s cooking.
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link href="/recipes">
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Back to all recipes</span>
          </Link>
        </Button>
      </Card>
    </div>
  );
}

