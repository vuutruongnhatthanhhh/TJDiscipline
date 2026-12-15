import Skeleton from "@/components/Skeleton";
import { AppPage } from "@/components/AppPage";

export default function PageSkeleton() {
  return (
    <AppPage>
      <div className="flex flex-col gap-2 border-b border-border pb-4 sm:pb-5">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-9 w-48 sm:h-10" />
      </div>
      <div className="grid gap-3 @xl/page:grid-cols-3">
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
      </div>
      <Skeleton className="h-48 rounded-2xl" />
    </AppPage>
  );
}
