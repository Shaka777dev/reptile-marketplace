"use client";
import { applicationFileUrlAction, documentUrlAction, evidenceUrlAction } from "@/app/actions/manage";

/** Opens a private file through a short-lived signed URL. */
export function PrivateLink({ path, kind, label = "Open" }: { path: string; kind: "document" | "evidence"; label?: string }) {
  return (
    <button type="button" className="ml-2 text-xs text-sky-700 hover:underline"
      onClick={async () => {
        const win = window.open("", "_blank");
        const url = kind === "evidence" ? await evidenceUrlAction(path) : await documentUrlAction(path);
        if (url && win) win.location.href = url; else win?.close();
      }}>
      {label} ↗
    </button>
  );
}

/** Opens an application document (admins only). */
export function ApplicationFileLink({ applicationId, which, label }: { applicationId: string; which: "licence" | "insurance"; label: string }) {
  return (
    <button type="button" className="btn btn-secondary btn-sm"
      onClick={async () => {
        const win = window.open("", "_blank");
        const url = await applicationFileUrlAction(applicationId, which);
        if (url && win) win.location.href = url; else win?.close();
      }}>
      {label} ↗
    </button>
  );
}
