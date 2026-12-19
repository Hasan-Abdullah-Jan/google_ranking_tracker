import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = ["Connect Google", "Pick your website", "Choose what to track"];

/** Progress across onboarding. `current` is 0-based. */
export function OnboardingSteps({ current }: { current: number }) {
  return (
    <ol className="mb-6 flex flex-wrap gap-x-5 gap-y-2 text-sm" aria-label="Setup progress">
      {STEPS.map((step, i) => (
        <li key={step} className="flex items-center gap-2" aria-current={i === current ? "step" : undefined}>
          <span
            className={cn(
              "flex size-6 items-center justify-center rounded-full text-xs font-semibold",
              i < current && "bg-good text-white",
              i === current && "bg-primary text-primary-foreground",
              i > current && "border text-muted-foreground",
            )}
          >
            {i < current ? <Check className="size-3.5" aria-label="Done" /> : i + 1}
          </span>
          <span className={i === current ? "font-medium" : "text-muted-foreground"}>{step}</span>
        </li>
      ))}
    </ol>
  );
}

const GOOGLE_ERRORS: Record<string, string> = {
  google_not_configured: "Connecting Google isn't switched on for this site yet.",
  google_state: "That connection attempt expired. Please try again.",
  google_denied: "Google access wasn't granted. SimpleRank needs read-only Search Console access to show your data.",
  google_scope: "Please tick the Search Console permission on Google's screen. We only ask for read-only access.",
  google_no_refresh: "Google didn't give us lasting access. Please connect again.",
  google_failed: "We couldn't connect to Google. Please try again.",
};

export function googleErrorMessage(code: string | undefined): string | null {
  if (!code) return null;
  return GOOGLE_ERRORS[code] ?? null;
}
