"use server";

import { headers } from "next/headers";
import { ACTIVITIES } from "@/config/activities";
import { EXTENSION, sniffFileType } from "@/lib/file-check";
import { checkFormToken } from "@/lib/form-token";
import { notifyNewApplication } from "@/lib/notify";
import { attemptWait, clientIp, recordAttempt, waitMessage } from "@/lib/rate-limit";
import { createServiceClient } from "@/lib/supabase/admin";
import type { ActionState } from "@/lib/types";
import { applicationSchema, firstError, formToObject } from "@/lib/validation";

const MAX_FILE = 5 * 1024 * 1024;
const THANKS = "Thanks! We've received your application. We'll check your licence and contact you within 2 working days.";

/** Public: a tour operator applies to join. Creates an application only, never an account. */
export async function submitApplicationAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  // 1. Bot checks first (cheap): hidden honeypot + signed timestamp.
  if (String(fd.get("company_url") ?? "") !== "") return { ok: true, message: THANKS }; // pretend success to bots
  const tokenState = checkFormToken(fd.get("form_token"));
  if (tokenState === "too_fast") return { ok: true, message: THANKS }; // bots submit instantly
  if (tokenState !== "ok") return { ok: false, message: "This form has expired. Please reload the page and try again." };

  // 2. Validate every field.
  const parsed = applicationSchema.safeParse(formToObject(fd, [], ["activities"]));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const v = parsed.data;
  const activities = v.activities.filter((a) => ACTIVITIES.some(([k]) => k === a));

  // 3. Rate limit: 2 applications per email and 5 per connection per day.
  const ip = await clientIp();
  const wait = await attemptWait("application", v.email, ip);
  if (wait > 0) return { ok: false, message: waitMessage(wait, "applications") };

  // 4. Check uploads by their real content, not their name.
  const licence = fd.get("licence_file");
  const insurance = fd.get("insurance_file");
  if (!(licence instanceof File) || licence.size === 0) return { ok: false, message: "Please upload a photo or PDF of your tour business licence." };
  const files: { field: "licence_path" | "insurance_path"; file: File }[] = [{ field: "licence_path", file: licence }];
  if (insurance instanceof File && insurance.size > 0) files.push({ field: "insurance_path", file: insurance });
  const checked: { field: "licence_path" | "insurance_path"; file: File; type: keyof typeof EXTENSION }[] = [];
  for (const f of files) {
    if (f.file.size > MAX_FILE) return { ok: false, message: "Each file must be 5 MB or smaller." };
    const type = await sniffFileType(f.file);
    if (!type) return { ok: false, message: "Upload a PDF, JPG, PNG or WebP file." };
    checked.push({ ...f, type });
  }

  await recordAttempt("application", v.email, ip, true);

  // 5. Store privately and save the application (server only).
  const service = createServiceClient();
  const id = crypto.randomUUID();
  const paths: Record<string, string> = {};
  for (const f of checked) {
    const path = `${id}/${f.field === "licence_path" ? "licence" : "insurance"}-${crypto.randomUUID()}.${EXTENSION[f.type]}`;
    const { error } = await service.storage.from("operator-applications").upload(path, f.file, { contentType: f.type });
    if (error) {
      console.error("application upload failed", error.message);
      return { ok: false, message: "Could not upload your file. Please try again." };
    }
    paths[f.field] = path;
  }

  const h = await headers();
  const { error } = await service.from("operator_applications").insert({
    id,
    business_name: v.business_name, contact_name: v.contact_name, email: v.email, phone: v.phone, line_id: v.line_id,
    location: v.location, activities, website: v.website, licence_number: v.licence_number,
    preferred_slug: v.preferred_slug, message: v.message,
    licence_path: paths.licence_path ?? null, insurance_path: paths.insurance_path ?? null,
    ip: ip || null, user_agent: (h.get("user-agent") ?? "").slice(0, 300) || null,
  });
  if (error) {
    console.error("application insert failed", error.code);
    if (Object.keys(paths).length) await service.storage.from("operator-applications").remove(Object.values(paths));
    return { ok: false, message: "Something went wrong. Please try again, or message us on WhatsApp." };
  }

  await notifyNewApplication({ applicationId: id, businessName: v.business_name, contactName: v.contact_name, email: v.email, location: v.location });
  return { ok: true, message: THANKS };
}
