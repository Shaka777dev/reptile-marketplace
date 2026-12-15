"use client";
import { useEffect, useRef } from "react";

type Snapshot = { name: string; value: string; checked?: boolean }[];

/**
 * React 19 clears a form after its server action finishes. That's fine after
 * a successful send, but losing everything you typed because of one mistake is
 * not. This hook remembers the fields on submit and puts them back when the
 * action returns (always, or only on errors with `keepOnSuccess: false`).
 */
export function useKeepFormValues(
  state: { ok: boolean } | null | undefined,
  { keepOnSuccess = true }: { keepOnSuccess?: boolean } = {},
) {
  const formRef = useRef<HTMLFormElement>(null);
  const snapshot = useRef<Snapshot | null>(null);

  const onSubmit = () => {
    const form = formRef.current;
    if (!form) return;
    snapshot.current = Array.from(form.elements).flatMap((el) => {
      if (el instanceof HTMLInputElement) {
        if (!el.name || el.type === "file" || el.type === "hidden" || el.type === "password") return [];
        return [{ name: el.name, value: el.value, checked: el.checked }];
      }
      if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
        return el.name ? [{ name: el.name, value: el.value }] : [];
      }
      return [];
    });
  };

  useEffect(() => {
    const form = formRef.current;
    const snap = snapshot.current;
    if (!form || !snap || !state) return;
    snapshot.current = null;
    if (state.ok && !keepOnSuccess) return;
    // Wait for React's own reset to finish, then restore.
    requestAnimationFrame(() => {
      const used = new Map<string, number>();
      for (const item of snap) {
        const nth = used.get(item.name) ?? 0;
        used.set(item.name, nth + 1);
        const el = form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
          `[name="${CSS.escape(item.name)}"]`,
        )[nth];
        if (!el) continue;
        if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
          // radios share a name: match by value instead of position
          const target = el.type === "radio"
            ? form.querySelector<HTMLInputElement>(`[name="${CSS.escape(item.name)}"][value="${CSS.escape(item.value)}"]`)
            : el;
          if (target) target.checked = !!item.checked;
        } else {
          el.value = item.value;
        }
      }
    });
  }, [state, keepOnSuccess]);

  return { formRef, onSubmit };
}
