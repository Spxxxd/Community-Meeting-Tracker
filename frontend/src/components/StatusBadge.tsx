import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// Status chips from the design palette — badge_info / badge_warning /
// badge_success / badge_danger, with a pulsing dot for overdue.
const STYLES: Record<string, string> = {
  scheduled: "bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950 dark:text-blue-200 dark:border-blue-900",
  proposed: "bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950 dark:text-blue-200 dark:border-blue-900",
  open: "bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950 dark:text-blue-200 dark:border-blue-900",
  in_progress: "bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950 dark:text-blue-200 dark:border-blue-900",
  under_review: "bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-900",
  maybe: "bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-900",
  approved: "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-900",
  completed: "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-900",
  going: "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-900",
  rejected: "bg-red-50 text-red-900 border-red-200 dark:bg-red-950 dark:text-red-200 dark:border-red-900",
  declined: "bg-red-50 text-red-900 border-red-200 dark:bg-red-950 dark:text-red-200 dark:border-red-900",
  archived: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
};

const LABELS: Record<string, string> = {
  scheduled: "Scheduled",
  proposed: "Proposed",
  under_review: "Under review",
  approved: "Approved",
  rejected: "Rejected",
  completed: "Completed",
  archived: "Archived",
  open: "Open",
  in_progress: "In progress",
  going: "Going",
  maybe: "Maybe",
  declined: "Declined",
};

export function StatusBadge({
  value,
  pulse = false,
  className,
}: {
  value: string;
  pulse?: boolean;
  className?: string;
}) {
  return (
    <Badge variant="outline" className={cn("gap-1.5 font-medium", STYLES[value], className)}>
      <span
        className={cn(
          "size-1.5 rounded-full bg-current",
          pulse && "animate-pulse motion-reduce:animate-none",
        )}
      />
      {pulse ? "Overdue" : LABELS[value] ?? value}
    </Badge>
  );
}

export function OverdueBadge({ className }: { className?: string }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1.5 border-red-200 bg-red-50 font-medium text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-200",
        className,
      )}
    >
      <span className="size-1.5 animate-pulse rounded-full bg-current motion-reduce:animate-none" />
      Overdue
    </Badge>
  );
}
