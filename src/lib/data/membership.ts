import { createAdminClient } from "@/lib/supabase/admin";

// Phần dùng chung cho những thứ có chủ và mời được thành viên (task chung, quỹ
// chung). Service role bỏ qua RLS, nên mọi hàm ghi đều phải tự kiểm tra quyền;
// trả về false khi không tồn tại hoặc không có quyền.

export interface Person {
  id: string;
  name: string;
}

async function listUsers() {
  const { data, error } = await createAdminClient().auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw error;
  return data.users.map((u) => ({
    id: u.id,
    name: (u.user_metadata?.full_name as string | undefined)?.trim() || `Người chơi #${u.id.slice(0, 4).toUpperCase()}`,
    isBlocked: !!u.banned_until && u.banned_until !== "none" && new Date(u.banned_until).getTime() > Date.now(),
  }));
}

export async function listInvitablePlayers(excludeUserId: string): Promise<Person[]> {
  const users = await listUsers();
  return users
    .filter((u) => u.id !== excludeUserId && !u.isBlocked)
    .map(({ id, name }) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));
}

export async function userNames(): Promise<Map<string, string>> {
  return new Map((await listUsers()).map((u) => [u.id, u.name]));
}

export function membershipOf(config: { table: string; memberTable: string; idColumn: string }) {
  const { table, memberTable, idColumn } = config;
  const members = () => createAdminClient().from(memberTable);

  async function isOwner(id: string, userId: string): Promise<boolean> {
    const { data, error } = await createAdminClient()
      .from(table)
      .select("id")
      .eq("id", id)
      .eq("owner_id", userId)
      .maybeSingle();
    if (error) throw error;
    return !!data;
  }

  // Người đã có thì giữ nguyên trạng thái.
  async function addInvites(id: string, userIds: string[]): Promise<void> {
    if (userIds.length === 0) return;
    const { error } = await members().upsert(
      userIds.map((user_id) => ({ [idColumn]: id, user_id })),
      { onConflict: `${idColumn},user_id`, ignoreDuplicates: true }
    );
    if (error) throw error;
  }

  return {
    // Tạo mới, chủ là thành viên luôn (kèm `ownerPatch` nếu bảng thành viên có cột riêng).
    async create(
      ownerId: string,
      row: Record<string, unknown>,
      inviteIds: string[],
      ownerPatch: Record<string, unknown> = {}
    ): Promise<string> {
      const admin = createAdminClient();
      const { data, error } = await admin.from(table).insert({ ...row, owner_id: ownerId }).select("id").single();
      if (error) throw error;
      const id = data.id as string;
      try {
        const { error: memberError } = await members().insert({
          [idColumn]: id,
          user_id: ownerId,
          status: "accepted",
          ...ownerPatch,
        });
        if (memberError) throw memberError;
        await addInvites(id, inviteIds);
      } catch (err) {
        await admin.from(table).delete().eq("id", id);
        throw err;
      }
      return id;
    },

    async update(id: string, userId: string, row: Record<string, unknown>): Promise<boolean> {
      if (!(await isOwner(id, userId))) return false;
      const { error } = await createAdminClient().from(table).update(row).eq("id", id);
      if (error) throw error;
      return true;
    },

    async remove(id: string, userId: string): Promise<boolean> {
      if (!(await isOwner(id, userId))) return false;
      const { error } = await createAdminClient().from(table).delete().eq("id", id);
      if (error) throw error;
      return true;
    },

    async invite(id: string, userId: string, inviteIds: string[]): Promise<boolean> {
      if (!(await isOwner(id, userId))) return false;
      await addInvites(id, inviteIds);
      return true;
    },

    // Chủ bỏ người khác ra, hoặc thành viên tự rời. Chủ không tự rời được, chỉ có thể xoá.
    async removeMember(id: string, userId: string, memberId: string): Promise<boolean> {
      const owner = await isOwner(id, userId);
      if (owner === (memberId === userId)) return false;
      const { data, error } = await members().delete().eq(idColumn, id).eq("user_id", memberId).select("user_id");
      if (error) throw error;
      return data.length > 0;
    },

    async respond(
      id: string,
      userId: string,
      accept: boolean,
      acceptPatch: Record<string, unknown> = {}
    ): Promise<boolean> {
      const { data, error } = await (accept
        ? members().update({ status: "accepted", ...acceptPatch })
        : members().delete()
      )
        .eq(idColumn, id)
        .eq("user_id", userId)
        .eq("status", "pending")
        .select("user_id");
      if (error) throw error;
      return data.length > 0;
    },
  };
}
