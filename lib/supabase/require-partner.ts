import { createClient } from "@/lib/supabase/server";

export async function requirePartner() {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    if (
      userError.name === "AuthSessionMissingError" ||
      userError.status === 401
    ) {
      return {
        ok: false as const,
        status: 401,
        error: "Sign in with an authorized partner account.",
      };
    }
    console.error("Partner authentication verification failed:", userError.name);
    return {
      ok: false as const,
      status: 503,
      error: "Unable to verify partner access right now.",
    };
  }
  if (!user) {
    return {
      ok: false as const,
      status: 401,
      error: "Sign in with an authorized partner account.",
    };
  }

  const { data: membership, error: membershipError } = await supabase
    .from("partner_members")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (membershipError) {
    console.error("Partner membership lookup failed:", membershipError.code);
    return {
      ok: false as const,
      status: 500,
      error: "Unable to verify partner access.",
    };
  }

  if (!membership) {
    return {
      ok: false as const,
      status: 403,
      error: "This account is not authorized to access reports.",
    };
  }

  return { ok: true as const, supabase, userId: user.id };
}
