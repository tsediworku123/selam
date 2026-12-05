import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function RecipeGridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-4">
      <p className="text-sm font-medium text-[#5C5248]">Loading recipes...</p>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: count }).map((_, index) => (
          <Card
            key={index}
            className="overflow-hidden border-[#e9e3ef] bg-white p-4"
          >
            <Skeleton className="aspect-[16/11] w-full rounded-xl" />
            <div className="mt-4 space-y-2.5">
              <Skeleton className="h-4 w-3/4 rounded-full bg-[#EFE5D5]" />
              <Skeleton className="h-3.5 w-1/3 rounded-full bg-[#EFE5D5]" />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

