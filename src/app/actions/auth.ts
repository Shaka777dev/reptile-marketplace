"use server";

import { redirect } from "next/navigation";
import { siteConfig } from "@/config/site";
import { adminDoorEnabled, isAdminDoor } from "@/lib/admin-door";
import { limitName, rememberDevice } from "@/lib/login-limit";
import { createClient } from "@/lib/supabase/server";
import { attemptWait, clientIp, recordAttempt, waitMessage } from "@/lib/rate-limit";
import type { ActionState } from "@/lib/types";

function safeNext(next: unknown) {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/") && !n.startsWith("//") ? n : "";
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Returns an error message, or null if the password is acceptable. */
function passwordProblem(password: string, email?: string | null): string | null {
  if (password.length < 10) return "Use at least 10 characters.";
  if (password.length > 128) return "Use 128 characters or fewer.";
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return "Include at least one letter and one number.";
  if (email && password.toLowerCase().includes(email.split("@")[0].toLowerCase())) return "Don't use your email name in your password.";
  return null;
}

// ---------------------------------------------------------------- sign in

export async function signInAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { ok: false, message: "Enter your email and password." };

  const ip = await clientIp();
  const who = await limitName(email, isAdminDoor(formData.get("door")));
  const wait = await attemptWait("login", who, ip);
  if (wait > 0) return { ok: false, message: waitMessage(wait, "failed sign-in attempts") };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  const { data: profile } = data.user
    ? await supabase.from("profiles").select("role").eq("id", data.user.id).single()
    : { data: null };
  // An admin password on the public page gets the same answer as a wrong password.
  const wrongDoor = profile?.role === "admin" && adminDoorEnabled() && !isAdminDoor(formData.get("door"));
  if (wrongDoor) await supabase.auth.signOut({ scope: "local" });
  if (error || !data.user || wrongDoor) {
    await recordAttempt("login", who, ip, false);
    const left = await attemptWait("login", who, ip);
    return {
      ok: false,
      message: left > 0
        ? waitMessage(left, "failed sign-in attempts")
        : "Incorrect email or password. Forgot it? Use “Forgot password” below.",
    };
  }
  await recordAttempt("login", who, ip, true);
  await rememberDevice(email);

  const next = safeNext(formData.get("next"));
  if (profile?.role === "admin" || profile?.role === "operator") redirect(next.startsWith("/manage") ? next : "/manage");
  await supabase.auth.signOut();
  return { ok: false, message: "This account doesn't have dashboard access yet. Ask the administrator to link it." };
}

// ---------------------------------------------------------------- forgot password

export type ResetState = { ok: boolean; message?: string; step?: "code"; email?: string } | null;

/** Step 1: email a 6-digit code (and a link) to the account. Never reveals whether the account exists. */
export async function requestPasswordResetAction(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return { ok: false, message: "Enter a valid email address." };

  const ip = await clientIp();
  const who = await limitName(email);
  const wait = await attemptWait("reset_request", who, ip);
  if (wait > 0) return { ok: false, message: waitMessage(wait, "reset requests") };
  await recordAttempt("reset_request", who, ip, true);

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteConfig.url}/auth/callback`,
  });
  if (error) console.error("resetPasswordForEmail", error.message);

  return {
    ok: true,
    step: "code",
    email,
    message: "If that email has an account, we've emailed it a reset link and code (check spam too). Open the link on this device, or enter the code below. It expires in 1 hour.",
  };
}

/** Step 2: check the emailed code, then set the new password and sign out every other device. */
export async function confirmPasswordResetAction(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const code = String(formData.get("code") ?? "").replace(/\s/g, "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const keep = { step: "code" as const, email };

  if (!EMAIL_RE.test(email)) return { ok: false, message: "Start again and enter your email.", };
  if (!/^\d{6,10}$/.test(code)) return { ok: false, message: "Enter the code from the email (numbers only).", ...keep };
  const problem = passwordProblem(password, email);
  if (problem) return { ok: false, message: problem, ...keep };
  if (password !== confirm) return { ok: false, message: "The two passwords don't match.", ...keep };

  const ip = await clientIp();
  const who = await limitName(email);
  const wait = await attemptWait("reset_verify", who, ip);
  if (wait > 0) return { ok: false, message: waitMessage(wait, "wrong codes"), ...keep };

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token: code, type: "recovery" });
  if (error) {
    await recordAttempt("reset_verify", who, ip, false);
    return { ok: false, message: "That code is wrong or has expired. Check the latest email, or request a new code.", ...keep };
  }
  await recordAttempt("reset_verify", who, ip, true);

  const { error: updErr } = await supabase.auth.updateUser({ password });
  if (updErr) return { ok: false, message: updErr.message, ...keep };

  await supabase.auth.signOut({ scope: "global" });
  redirect("/login?reset=1");
}

// ---------------------------------------------------------------- set / change password

/** Used after an invite or a password-reset link (user already has a session from the link). */
export async function setPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? password);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: "Your link has expired. Request a new one from the sign-in page." };
  const problem = passwordProblem(password, user.email);
  if (problem) return { ok: false, message: problem };
  if (password !== confirm) return { ok: false, message: "The two passwords don't match." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { ok: false, message: error.message };
  await supabase.auth.signOut({ scope: "global" });
  redirect("/login?reset=1");
}

/** Signed-in user changes their password; requires the current one. */
export async function changePasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const current = String(formData.get("current") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) redirect("/login?next=/manage/account");
  const email = user.email.toLowerCase();

  const problem = passwordProblem(password, email);
  if (problem) return { ok: false, message: problem };
  if (password !== confirm) return { ok: false, message: "The two new passwords don't match." };
  if (password === current) return { ok: false, message: "Choose a password you haven't just used." };

  const ip = await clientIp();
  const wait = await attemptWait("password_change", email, ip);
  if (wait > 0) return { ok: false, message: waitMessage(wait, "wrong passwords") };

  const { error: authErr } = await supabase.auth.signInWithPassword({ email, password: current });
  if (authErr) {
    await recordAttempt("password_change", email, ip, false);
    return { ok: false, message: "Your current password is incorrect." };
  }
  await recordAttempt("password_change", email, ip, true);

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { ok: false, message: error.message };
  // Sign out other devices but keep this one
  await supabase.auth.signOut({ scope: "others" });
  return { ok: true, message: "Password changed. Other devices have been signed out." };
}
