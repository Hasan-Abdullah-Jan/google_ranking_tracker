"use client";

import * as React from "react";
import Link from "next/link";
import { useFormStatus } from "react-dom";
import { AlertCircle, ArrowRight, Globe, Loader2 } from "lucide-react";
import { addWebsite, type FormState } from "@/app/(app)/onboarding/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type PickerProperty = { value: string; label: string; hint: string; addedSiteId?: string };
export type PickerGroup = { email: string; properties: PickerProperty[] };

/** Radio list of Search Console properties, grouped by Google account. */
export function PropertyPicker({ groups, defaultValue, atLimit }: { groups: PickerGroup[]; defaultValue?: string; atLimit: string | null }) {
  const [state, action] = React.useActionState<FormState, FormData>(addWebsite, { status: "idle" });

  return (
    <form action={action} className="flex flex-col gap-5">
      {groups.map((group) => (
        <fieldset key={group.email} className="flex min-w-0 flex-col gap-2">
          <legend className="mb-2 max-w-full truncate text-xs font-medium uppercase tracking-wide text-muted-foreground">{group.email}</legend>
          {group.properties.map((p) =>
            p.addedSiteId ? (
              <div key={p.value} className="flex items-center gap-3 rounded-lg border bg-muted/40 px-4 py-3">
                <Globe className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{p.label}</span>
                  <span className="block truncate text-xs text-muted-foreground">{p.hint}</span>
                </span>
                <Badge variant="good">Added</Badge>
                <Link href={`/sites/${p.addedSiteId}/overview`} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
                  Open
                </Link>
              </div>
            ) : (
              <label
                key={p.value}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-lg border bg-card px-4 py-3 transition-colors hover:bg-accent",
                  "has-[:checked]:border-primary has-[:checked]:bg-primary-soft/50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                )}
              >
                <input type="radio" name="property" value={p.value} defaultChecked={p.value === defaultValue} className="size-4 accent-[var(--primary)]" required />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{p.label}</span>
                  <span className="block truncate text-xs text-muted-foreground">{p.hint}</span>
                </span>
              </label>
            ),
          )}
        </fieldset>
      ))}

      {(state.status === "error" || atLimit) && (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-bad/30 bg-bad/5 px-3 py-2 text-sm text-bad">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>{state.status === "error" ? state.message : atLimit}</p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton disabled={Boolean(atLimit)} />
        <a href="/api/google/connect" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
          Use a different Google account
        </a>
      </div>
    </form>
  );
}

function SubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" disabled={disabled || pending}>
      {pending ? (
        <>
          <Loader2 className="animate-spin" aria-hidden /> Adding…
        </>
      ) : (
        <>
          Continue <ArrowRight />
        </>
      )}
    </Button>
  );
}
