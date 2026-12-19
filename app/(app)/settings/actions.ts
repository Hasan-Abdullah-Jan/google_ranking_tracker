"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { disconnect } from "@/lib/google/connections";
import { createClient } from "@/lib/supabase/server";

const id = z.uuid();

/** Revokes our access at Google and deletes the stored token. Websites stay, paused, until reconnected. */
export async function disconnectGoogle(connectionId: string): Promise<void> {
  const user = await requireUser("/settings");
  const parsed = id.safeParse(connectionId);
  if (!parsed.success) return;
  await disconnect(user.id, parsed.data);
  // The sidebar and every site page read connection state: drop all cached routes.
  revalidatePath("/", "layout");
}

/** Deletes a website and all its data (keywords, history, audits cascade). RLS limits it to the owner. */
export async function removeWebsite(websiteId: string): Promise<void> {
  await requireUser("/settings");
  const parsed = id.safeParse(websiteId);
  if (!parsed.success) return;
  const supabase = await createClient();
  const { error } = await supabase.from("websites").delete().eq("id", parsed.data);
  if (error) throw new Error(`Could not remove website: ${error.message}`);
  revalidatePath("/", "layout");
}
