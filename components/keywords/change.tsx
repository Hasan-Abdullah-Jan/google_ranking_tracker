import { ArrowDown, ArrowUp } from "lucide-react";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Signed change, coloured by good or bad. For positions, positive already means "moved up" (blueprint §6). */
export function Change({ value, unit }: { value: number | null; unit: "clicks" | "positions" }) {
  if (value == null || value === 0) return <span className="text-muted-foreground">—</span>;
  const up = value > 0;
  const Arrow = up ? ArrowUp : ArrowDown;
  const shown = unit === "positions" ? Math.abs(value).toFixed(1) : formatNumber(Math.abs(value));
  return (
    <span className={cn("inline-flex items-center gap-0.5 font-medium", up ? "text-good" : "text-bad")}>
      <Arrow className="size-3.5" aria-hidden />
      {shown}
      <span className="sr-only">{unit === "positions" ? (up ? " positions up" : " positions down") : up ? " more clicks" : " fewer clicks"}</span>
    </span>
  );
}
