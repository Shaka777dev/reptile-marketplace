"use server";

import { revalidatePath } from "next/cache";
import { requireBreeder } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Breeder reports they've received the money. An administrator still
 *  verifies and confirms — breeders cannot mark orders paid themselves. */
export async function acknowledgePaymentAction(orderId: string) {
  await requireBreeder();
  const supabase = await createClient();
  const { error } = await supabase.rpc("breeder_acknowledge_payment", { p_order_id: orderId });
  if (error) throw new Error(error.message);
  revalidatePath("/breeder");
}
