"use client";
import { useState } from "react";
import { validReceipt, readReceiptStatus, type ReceiptStatus } from "@/lib/foundation-preview/deletion-receipt";
export function ReceiptCheck() {
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<ReceiptStatus | "unavailable" | null>(null);
  async function check(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !validReceipt(code.trim())) return;
    setPending(true); setStatus(null);
    try {
      const response = await fetch("/account-deletion-status/check", {
        method: "POST", headers: { "Content-Type": "text/plain" }, body: code.trim(),
        credentials: "omit", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12000),
      });
      setStatus(response.ok ? readReceiptStatus((await response.json()).status) : "unavailable");
    } catch { setStatus("unavailable"); }
    finally { setPending(false); setCode(""); }
  }
  return <form className="grid gap-3" onSubmit={check}>
    <label className="grid gap-2">Receipt code
      <input className="rounded-lg border p-3" type="password" value={code} onChange={event=>setCode(event.target.value)} autoComplete="off" spellCheck={false} maxLength={64} required/>
    </label>
    <button className="rounded-lg border p-3" type="submit" disabled={pending || !validReceipt(code.trim())}>{pending ? "Checking…" : "Check status"}</button>
    <p role="status">{status === "pending" ? "Deletion is awaiting verified completion." : status === "complete" ? "Removal of your Acadyra account and personal application records has been verified." : status === "unknown" ? "No matching accepted request is available, or the receipt has expired. This does not prove that deletion failed." : status === "unavailable" ? "Status is temporarily unavailable. Try again later." : ""}</p>
    <p>Keep the receipt private. It expires 30 days after verified completion.</p>
  </form>;
}
