"use client";

import { Database } from "lucide-react";
import { hasSupabaseEnv } from "@/lib/supabase";

export function SetupNotice() {
  if (hasSupabaseEnv) return null;

  return (
    <div className="notice" role="status">
      <Database size={20} aria-hidden />
      <div>
        <strong>Supabase is not configured yet.</strong>
        <span>
          Create `speaking-exam-mvp/.env.local` from `.env.example`, then run the SQL in
          `supabase/schema.sql`.
        </span>
      </div>
    </div>
  );
}
