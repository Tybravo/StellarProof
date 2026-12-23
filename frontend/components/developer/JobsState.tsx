import type { ReactNode } from "react";
import EmptyJobs from "@/components/ui/EmptyStates/EmptyJobs";
import JobsSkeleton, { type JobsView } from "./JobsSkeleton";

interface JobsStateProps {
  /** A page of jobs is being fetched. */
  isLoading: boolean;
  /** Number of jobs loaded. */
  count: number;
  view?: JobsView;
  /** Pass only while filters are active. */
  onClearFilters?: () => void;
  /** The loaded jobs. */
  children: ReactNode;
}

/** Shows the skeleton while jobs load, the empty state when there are none, and otherwise the jobs. */
export default function JobsState({
  isLoading,
  count,
  view,
  onClearFilters,
  children,
}: JobsStateProps) {
  if (isLoading) return <JobsSkeleton view={view} />;
  if (count === 0) return <EmptyJobs onClearFilters={onClearFilters} />;
  return <>{children}</>;
}
