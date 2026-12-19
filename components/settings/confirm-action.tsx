"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * A destructive button that asks once before it acts. The question replaces the
 * button in place, so there is no modal to trap focus or lose on mobile.
 */
export function ConfirmAction({
  label,
  question,
  confirmLabel,
  action,
}: {
  label: string;
  question: string;
  confirmLabel: string;
  action: () => Promise<void>;
}) {
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);

  if (!asking) {
    return (
      <Button variant="ghost" size="sm" className="text-bad hover:bg-bad-soft hover:text-bad" onClick={() => setAsking(true)}>
        {label}
      </Button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={question}>
      <span className="text-sm">{failed ? "That didn't work. Try again?" : question}</span>
      <Button
        size="sm"
        className="bg-bad text-background hover:bg-bad/90"
        disabled={pending}
        autoFocus
        onClick={() =>
          start(async () => {
            setFailed(false);
            try {
              await action();
            } catch {
              setFailed(true);
            }
          })
        }
      >
        {pending && <Loader2 className="animate-spin" aria-hidden />}
        {confirmLabel}
      </Button>
      <Button variant="ghost" size="sm" disabled={pending} onClick={() => setAsking(false)}>
        Cancel
      </Button>
    </div>
  );
}
