"use client";

import * as React from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Local-state actions for now; Prompt 8 wires them to recommendations.status. */
export function OpportunityActions() {
  const [status, setStatus] = React.useState<"open" | "done" | "dismissed">("open");
  if (status !== "open") {
    return (
      <div className="flex items-center gap-3 text-sm text-muted-foreground" role="status">
        {status === "done" ? "Marked as done. We'll confirm the fix when Google's data shows it." : "Dismissed."}
        <Button variant="link" size="sm" className="h-auto px-0" onClick={() => setStatus("open")}>Undo</Button>
      </div>
    );
  }
  return (
    <>
      <Button size="sm" variant="soft" onClick={() => setStatus("done")}>
        <Check /> Mark done
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setStatus("dismissed")}>
        <X /> Dismiss
      </Button>
    </>
  );
}
