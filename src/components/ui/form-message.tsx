import type { ActionState } from "@/lib/types";

export function FormMessage({ state }: { state: ActionState }) {
  if (!state?.message) return null;
  return (
    <p
      role={state.ok ? "status" : "alert"}
      className={`rounded-xl border px-4 py-3 text-sm ${
        state.ok ? "border-forest-500/40 bg-forest-900/40 text-forest-300" : "border-danger/40 bg-danger/10 text-danger"
      }`}
    >
      {state.message}
    </p>
  );
}
