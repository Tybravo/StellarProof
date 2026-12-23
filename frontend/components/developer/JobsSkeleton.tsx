import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/utils/cn";

export type JobsView = "list" | "grid" | "table";

const PANEL =
  "rounded-2xl border border-gray-200 bg-white dark:border-white/10 dark:bg-darkblue";

function GridCard() {
  return (
    <div data-testid="job-skeleton-item" className={cn(PANEL, "space-y-4 p-4")}>
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-6 w-20 rounded-full" />
      </div>
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-2 w-full rounded-full" />
      <div className="flex justify-between">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-3 w-12" />
      </div>
    </div>
  );
}

function ListRow() {
  return (
    <div data-testid="job-skeleton-item" className="flex items-center gap-4 p-4">
      <Skeleton className="h-10 w-10 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-3 w-1/3" />
      </div>
      <Skeleton className="h-6 w-20 shrink-0 rounded-full" />
    </div>
  );
}

function TableRow() {
  return (
    <div
      data-testid="job-skeleton-item"
      className="grid grid-cols-2 items-center gap-4 p-4 sm:grid-cols-4"
    >
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-6 w-20 rounded-full" />
      <Skeleton className="hidden h-4 w-full sm:block" />
      <Skeleton className="hidden h-4 w-2/3 sm:block" />
    </div>
  );
}

interface JobsSkeletonProps {
  /** Layout the jobs will load into, so the page does not jump. */
  view?: JobsView;
  count?: number;
  className?: string;
}

/** Placeholder for the job dashboard while jobs are being fetched. */
export default function JobsSkeleton({ view = "table", count = 6, className }: JobsSkeletonProps) {
  const Item = view === "grid" ? GridCard : view === "list" ? ListRow : TableRow;
  const items = Array.from({ length: count }, (_, index) => <Item key={index} />);

  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">Loading jobs…</span>
      <div aria-hidden="true">
        {view === "grid" ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{items}</div>
        ) : (
          <div className={cn(PANEL, "divide-y divide-gray-200 overflow-hidden dark:divide-white/10")}>
            {view === "table" && (
              <div className="grid grid-cols-2 gap-4 bg-gray-50 p-4 dark:bg-white/5 sm:grid-cols-4">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-3 w-16" />
                <Skeleton className="hidden h-3 w-16 sm:block" />
                <Skeleton className="hidden h-3 w-16 sm:block" />
              </div>
            )}
            {items}
          </div>
        )}
      </div>
    </div>
  );
}
