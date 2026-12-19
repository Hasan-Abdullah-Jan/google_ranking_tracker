"use client";

import * as React from "react";
import { Dialog as Primitive } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Sheet = Primitive.Root;
export const SheetTrigger = Primitive.Trigger;
export const SheetClose = Primitive.Close;
export const SheetTitle = Primitive.Title;
export const SheetDescription = Primitive.Description;

const SIDES = {
  /** Navigation on small screens. */
  left: "inset-y-0 left-0 w-72 max-w-[85vw] border-r bg-sidebar animate-slide-in-left",
  /** Details for an item on the page. */
  right: "inset-y-0 right-0 w-full max-w-xl border-l bg-background animate-slide-in-right",
};

export function SheetContent({
  className,
  children,
  side = "left",
  closeLabel = "Close menu",
  ...props
}: React.ComponentProps<typeof Primitive.Content> & { side?: keyof typeof SIDES; closeLabel?: string }) {
  return (
    <Primitive.Portal>
      <Primitive.Overlay className="fixed inset-0 z-50 bg-black/40 animate-in" />
      <Primitive.Content
        className={cn(
          "fixed z-50 flex flex-col shadow-xl outline-none",
          SIDES[side],
          className,
        )}
        {...props}
      >
        {children}
        <Primitive.Close className="absolute right-3 top-3 rounded-md p-1.5 text-muted-foreground hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring outline-none">
          <X className="size-4" />
          <span className="sr-only">{closeLabel}</span>
        </Primitive.Close>
      </Primitive.Content>
    </Primitive.Portal>
  );
}
