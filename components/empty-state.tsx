import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description: React.ReactNode;
  /** Buttons or links; keep to one primary action. */
  action?: React.ReactNode;
  className?: string;
};

/** Explains what will appear here and how to get there. Never a blank panel. */
export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-xl border border-dashed bg-card px-6 py-14 text-center", className)}>
      <div className="mb-4 flex size-11 items-center justify-center rounded-full bg-primary-soft text-primary-soft-foreground">
        <Icon className="size-5" aria-hidden />
      </div>
      <h2 className="text-base font-semibold tracking-tight">{title}</h2>
      <div className="mt-1.5 max-w-md text-sm text-muted-foreground">{description}</div>
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}
