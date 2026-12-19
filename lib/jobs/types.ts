import type { Database } from "@/lib/supabase/database.types";

export type Job = Database["public"]["Tables"]["sync_jobs"]["Row"];
export type JobKind = Database["public"]["Enums"]["job_kind"];
