"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function SignOutButton() {
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    setError(false);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();
      if (error) {
        const { data } = await supabase.auth.getSession();
        if (data.session) throw error;
      }
    } catch {
      setError(true);
      setSigningOut(false);
      return;
    }

    window.location.replace("/login");
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleSignOut}
        disabled={signingOut}
        className="rounded-full bg-surface-elevated px-4 py-2 text-sm font-bold text-text-muted ring-1 ring-border transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:opacity-60"
      >
        {signingOut ? "Đang thoát..." : "Đăng xuất"}
      </button>
      {error && <p role="alert" className="mt-2 text-xs text-sad-soft">Đăng xuất thất bại. Vui lòng thử lại.</p>}
    </div>
  );
}
