import type { EmptyStateProps } from "@/components/ui/empty-state";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

export type ErrorStateProps = Omit<EmptyStateProps, "role" | "tone">;

export function ErrorState({ className, ...props }: ErrorStateProps) {
  return (
    <EmptyState
      {...props}
      role="alert"
      tone="error"
      className={cn(
        "border-rose-200 bg-rose-50/75 dark:border-rose-900/70 dark:bg-rose-950/25",
        className,
      )}
    />
  );
}
