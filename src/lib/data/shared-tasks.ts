import { createAdminClient } from "@/lib/supabase/admin";
import { membershipOf, userNames } from "@/lib/data/membership";
import { vnTodayISO } from "@/lib/date";
import { isClosed, type SharedTask, type SharedTaskMember, type TaskFields } from "@/lib/habits";

const membership = membershipOf({
  table: "shared_tasks",
  memberTable: "shared_task_members",
  idColumn: "task_id",
});

export const deleteSharedTask = membership.remove;
export const inviteToSharedTask = membership.invite;
export const removeSharedTaskMember = membership.removeMember;

interface TaskRow extends Omit<SharedTask, "members"> {
  members: Omit<SharedTaskMember, "name">[];
}

function toRow({ title, checkTime, windowMinutes }: TaskFields) {
  return { title, check_time: checkTime, window_minutes: windowMinutes };
}

export async function listSharedTasks(userId: string): Promise<SharedTask[]> {
  const [{ data, error }, names] = await Promise.all([
    createAdminClient().rpc("get_shared_tasks", { viewer: userId }),
    userNames(),
  ]);
  if (error) throw error;

  return (data as TaskRow[]).map((task) => {
    const joined = task.members.some((m) => m.userId === userId && m.status === "accepted");
    return {
      ...task,
      members: task.members.map((m) => ({
        ...m,
        name: names.get(m.userId) ?? "Người chơi",
        // Chưa nhận lời mời thì chưa xem được lịch của người khác.
        dates: joined ? m.dates : [],
      })),
    };
  });
}

export async function createSharedTask(ownerId: string, fields: TaskFields, inviteIds: string[]): Promise<string> {
  return membership.create(ownerId, toRow(fields), inviteIds, { joined_on: vnTodayISO() });
}

export async function updateSharedTask(taskId: string, userId: string, fields: TaskFields): Promise<boolean> {
  return membership.update(taskId, userId, toRow(fields));
}

export async function respondToInvite(taskId: string, userId: string, accept: boolean): Promise<boolean> {
  return membership.respond(taskId, userId, accept, { joined_on: vnTodayISO() });
}

// Chỉ điểm danh được cho hôm nay (giờ Việt Nam), trước hạn của task.
export async function setSharedCheckin(
  taskId: string,
  userId: string,
  checked: boolean
): Promise<boolean | "closed"> {
  const admin = createAdminClient();
  const { data: member, error: memberError } = await admin
    .from("shared_task_members")
    .select("task:shared_tasks!inner(check_time, window_minutes)")
    .eq("task_id", taskId)
    .eq("user_id", userId)
    .eq("status", "accepted")
    .maybeSingle();
  if (memberError) throw memberError;
  if (!member) return false;

  const task = member.task as unknown as { check_time: string; window_minutes: number };
  const now = new Date();
  if (isClosed({ checkTime: task.check_time, windowMinutes: task.window_minutes }, now)) return "closed";

  const row = { task_id: taskId, user_id: userId, check_date: vnTodayISO(now) };
  const { error } = checked
    ? await admin
        .from("shared_task_checkins")
        .upsert(row, { onConflict: "task_id,user_id,check_date", ignoreDuplicates: true })
    : await admin.from("shared_task_checkins").delete().match(row);
  if (error) throw error;
  return true;
}
