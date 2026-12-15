import "server-only";
import { cache } from "react";
import { createPublicClient } from "./supabase/public";
import type { Operator, TourWithImages } from "./types";

const TOUR_SELECT = "*, images:tour_images(id, tour_id, storage_path, alt_text, width, height, sort_order)";

function sortImages<T extends { images: { sort_order: number }[] }>(t: T): T {
  t.images = [...(t.images ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  return t;
}

/** Active operator by slug (RLS hides inactive operators from the public). */
export const getOperatorBySlug = cache(async (slug: string) => {
  const supabase = createPublicClient();
  const { data } = await supabase.from("operators").select("*").eq("slug", slug).eq("status", "active").maybeSingle();
  return (data as Operator | null) ?? null;
});

export const getOperatorTours = cache(async (operatorId: string) => {
  const supabase = createPublicClient();
  const { data } = await supabase
    .from("tours")
    .select(TOUR_SELECT)
    .eq("operator_id", operatorId)
    .eq("status", "active")
    .order("is_featured", { ascending: false })
    .order("sort_order")
    .order("created_at");
  return ((data ?? []) as TourWithImages[]).map(sortImages);
});

export const getTour = cache(async (operatorId: string, tourSlug: string) => {
  const supabase = createPublicClient();
  const { data } = await supabase
    .from("tours")
    .select(TOUR_SELECT)
    .eq("operator_id", operatorId)
    .eq("slug", tourSlug)
    .eq("status", "active")
    .maybeSingle();
  return data ? sortImages(data as TourWithImages) : null;
});

/** Which payment options an operator offers (without exposing any details). */
export const getPaymentOptions = cache(async (operatorId: string) => {
  const supabase = createPublicClient();
  const { data } = await supabase.rpc("operator_payment_options", { p_operator_id: operatorId });
  const row = (Array.isArray(data) ? data[0] : data) as { card: boolean; promptpay: boolean } | null;
  return { card: !!row?.card, promptpay: !!row?.promptpay };
});

export async function getAvailability(tourId: string, from: string, to: string) {
  const supabase = createPublicClient();
  const { data } = await supabase.rpc("tour_availability", { p_tour_id: tourId, p_from: from, p_to: to });
  return (data ?? []) as { day: string; spots_left: number; bookable: boolean }[];
}

export async function getFeaturedOperators() {
  // The home page is pre-built; never let a missing/unreachable database break the build.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return [];
  const supabase = createPublicClient();
  const { data } = await supabase
    .from("operators")
    .select("*")
    .eq("status", "active")
    .eq("is_featured", true)
    .order("name")
    .limit(12);
  return (data ?? []) as Operator[];
}

/** True while the operator's online booking is paused for an unpaid platform invoice. */
export const getOperatorPaused = cache(async (operatorId: string) => {
  const supabase = createPublicClient();
  const { data } = await supabase.rpc("operator_billing_hold", { p_operator_id: operatorId });
  return data === true;
});
