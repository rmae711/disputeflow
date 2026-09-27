import { createClient } from "@/lib/supabase/server";

const MANAGER_ROLES = ["owner", "coo", "manager", "cs_manager"];

type SupabaseServer = Awaited<ReturnType<typeof createClient>>;

export type SessionContext = {
  supabase: SupabaseServer;
  userId: string;
  email: string;
  profileId: string | null;
  displayName: string;
  role: string;
  isManager: boolean;
};

/** Resolve the signed-in user + their CaseFlow role. Returns null if unauthenticated. */
export async function getSessionContext(): Promise<SessionContext | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profile }, { data: roles }] = await Promise.all([
    supabase.from("profiles").select("id, display_name").eq("user_id", user.id).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", user.id),
  ]);

  const roleList = (roles ?? []).map((r) => r.role as string);
  const isManager = roleList.some((r) => MANAGER_ROLES.includes(r));
  const role = roleList[0] || "member";

  return {
    supabase,
    userId: user.id,
    email: user.email ?? "",
    profileId: profile?.id ?? null,
    displayName: profile?.display_name || user.email?.split("@")[0] || "User",
    role,
    isManager,
  };
}
