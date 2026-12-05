"use client";
import { documentUrlAction, evidenceUrlAction } from "@/app/actions/admin";

/** Opens a private file through a short-lived signed URL. */
export function DocumentLink({ path, kind = "document", label = "Open" }: { path: string; kind?: "document" | "evidence"; label?: string }) {
  return (
    <button
      type="button"
      className="ml-2 text-xs text-forest-300 hover:underline"
      onClick={async () => {
        const win = window.open("", "_blank");
        const url = kind === "evidence" ? await evidenceUrlAction(path) : await documentUrlAction(path);
        if (url && win) win.location.href = url;
        else win?.close();
      }}
    >
      {label} ↗
    </button>
  );
}
