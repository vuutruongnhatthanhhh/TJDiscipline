"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function SettingsPage() {
  const router = useRouter();
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [accountName, setAccountName] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) return;
      setAccountEmail(data.user.email ?? null);
      setAccountName((data.user.user_metadata?.full_name as string | undefined) ?? null);
    });

    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => setIsAdmin(!!data.isAdmin))
      .catch(() => setIsAdmin(false));
  }, []);

  async function handleSignOut() {
    setSigningOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6 px-5 pt-6 md:mx-auto md:max-w-2xl md:px-10 md:pt-10">
      <header>
        <p className="text-sm font-medium text-text-muted">Cài đặt</p>
        <h1 className="font-display text-2xl font-bold text-text">Tài khoản</h1>
      </header>

      <div className="flex items-center justify-between rounded-3xl bg-surface p-5 ring-1 ring-border">
        <div>
          <p className="text-sm font-bold text-text">{accountName || "Tài khoản"}</p>
          <p className="text-xs text-text-muted">{accountEmail ?? "..."}</p>
        </div>
        <button
          onClick={handleSignOut}
          disabled={signingOut}
          className="rounded-full bg-surface-elevated px-4 py-2 text-xs font-bold text-text-muted ring-1 ring-border disabled:opacity-60"
        >
          {signingOut ? "Đang thoát..." : "Đăng xuất"}
        </button>
      </div>

      {isAdmin && (
        <Link
          href="/admin"
          className="flex items-center justify-between rounded-3xl bg-surface p-5 ring-1 ring-border"
        >
          <div>
            <p className="text-sm font-bold text-text">🛠️ Trang quản trị</p>
            <p className="text-xs text-text-muted">Quản lý người dùng</p>
          </div>
          <span className="text-text-faint">→</span>
        </Link>
      )}
    </div>
  );
}
