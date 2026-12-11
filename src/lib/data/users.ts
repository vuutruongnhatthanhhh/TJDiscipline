import { createAdminClient } from "@/lib/supabase/admin";
import { isAdminEmail } from "@/lib/auth";

export interface AppUser {
  id: string;
  email: string;
  fullName: string;
  createdAt: string;
  lastSignInAt: string | null;
  isBlocked: boolean;
  isAdmin: boolean;
}

export async function listAppUsers(): Promise<AppUser[]> {
  const admin = createAdminClient();
  const { data: userData, error: userError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (userError) throw userError;

  return userData.users
    .map((u) => {
      const bannedUntil = u.banned_until && u.banned_until !== "none" ? new Date(u.banned_until).getTime() : 0;
      const email = u.email ?? "";
      return {
        id: u.id,
        email,
        fullName: (u.user_metadata?.full_name as string | undefined) || "",
        createdAt: u.created_at,
        lastSignInAt: u.last_sign_in_at ?? null,
        isBlocked: bannedUntil > Date.now(),
        isAdmin: isAdminEmail(email),
      };
    })
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

const BAN_FOREVER_DURATION = "876000h"; // ~100 years

export async function setUserBlocked(id: string, blocked: boolean): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(id, {
    ban_duration: blocked ? BAN_FOREVER_DURATION : "none",
  });
  if (error) throw error;
}

export async function deleteAppUser(id: string): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) throw error;
}
