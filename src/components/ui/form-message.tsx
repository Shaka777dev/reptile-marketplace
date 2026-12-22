import type { ActionState } from "@/lib/types";

export function FormMessage({ state }: { state: ActionState }) {
  if (!state?.message) return null;
  return (
    <p
      role={state.ok ? "status" : "alert"}
      className={`note ${state.ok ? "note-paid" : "note-bad"}`}
    >
      {state.message}
    </p>
  );
}
