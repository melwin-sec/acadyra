"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { authorizationOutcome, canConfirm, deletionRequest, readChallenge, type Challenge } from "./deletion-client";
import { loadGoogleIdentity } from "./google-identity";
import { createDeletionReceipt } from "@/lib/foundation-preview/deletion-receipt";

type Stage = "review" | "starting" | "google" | "confirm" | "submitting" | "accepted" | "rejected" | "unknown" | "expired" | "unavailable";

export function DeleteAccount({ ownerId }: { ownerId: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const googleButton = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const challenge = useRef<Challenge | null>(null);
  const credential = useRef<string | null>(null);
  const deadline = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stageRef = useRef<Stage>("review");
  const [stage, setStage] = useState<Stage>("review");
  const [confirmation, setConfirmation] = useState("");
  const [receipt, setReceipt] = useState<{receipt:string;hash:string} | null>(null);
  const [savedReceipt, setSavedReceipt] = useState(false);

  function move(next: Stage) { stageRef.current = next; setStage(next); }

  function clearProof() {
    generation.current++;
    request.current?.abort();
    request.current = null;
    credential.current = null;
    challenge.current = null;
    deadline.current = 0;
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    googleButton.current?.replaceChildren();
  }

  useLayoutEffect(() => {
    const modal = dialog.current;
    const button = googleButton.current;
    const clear = () => {
      generation.current++;
      request.current?.abort();
      request.current = null;
      credential.current = null;
      challenge.current = null;
      deadline.current = 0;
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
      button?.replaceChildren();
      modal?.close();
      // A retained Next.js route must not revive an old confirmation or proof.
      const next = stageRef.current === "submitting" ? "unknown" :
        stageRef.current === "accepted" || stageRef.current === "unknown" ? stageRef.current : "review";
      stageRef.current = next;
      setStage(next);
      setConfirmation("");
      setReceipt(null);
      setSavedReceipt(false);
    };
    window.addEventListener("pagehide", clear);
    return () => { window.removeEventListener("pagehide", clear); clear(); };
  }, []);

  function close() {
    if (stageRef.current === "submitting") return;
    clearProof();
    setConfirmation("");
    setReceipt(null);
    setSavedReceipt(false);
    if (stageRef.current !== "accepted" && stageRef.current !== "unknown") move("review");
    dialog.current?.close();
  }

  async function start() {
    if (stageRef.current !== "review" || confirmation !== "DELETE") return;
    clearProof();
    const attempt = generation.current;
    const controller = new AbortController();
    request.current = controller;
    deadline.current = Date.now() + 295000;
    move("starting");
    timer.current = setTimeout(() => {
      if (generation.current !== attempt || stageRef.current === "submitting") return;
      clearProof();
      move("expired");
    }, 295000);
    try {
      const result = await deletionRequest(ownerId, { action: "start" }, controller.signal);
      if (generation.current !== attempt) return;
      if (result.status !== 200) throw new Error("Intent unavailable");
      const next = readChallenge(await result.json());
      if (!next) throw new Error("Invalid challenge");
      const privateReceipt = await createDeletionReceipt();
      const api = await loadGoogleIdentity();
      if (generation.current !== attempt || !googleButton.current) return;
      challenge.current = next;
      setReceipt(privateReceipt);
      setSavedReceipt(false);
      api.initialize({
        client_id: next.clientId, nonce: next.googleNonce, essential_claims: "auth_time",
        ux_mode: "popup", auto_select: false, button_auto_select: false,
        callback: value => {
          if (generation.current !== attempt || stageRef.current !== "google" || Date.now() >= deadline.current) return;
          if (typeof value.credential !== "string" || !value.credential || value.credential.length > 16000) {
            clearProof(); move("unavailable"); return;
          }
          credential.current = value.credential;
          googleButton.current?.replaceChildren();
          move("confirm");
        },
      });
      api.renderButton(googleButton.current, { type: "standard", size: "large", text: "signin_with", width: 240 });
      move("google");
    } catch {
      if (generation.current === attempt) { clearProof(); move("unavailable"); }
    }
  }

  async function submit() {
    const proof = credential.current, intent = challenge.current;
    if (stageRef.current !== "confirm" || !receipt || !savedReceipt || !intent || !proof || !canConfirm(confirmation, proof, deadline.current, Date.now())) return;
    move("submitting");
    clearProof();
    const attempt = generation.current;
    const controller = new AbortController();
    request.current = controller;
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await deletionRequest(ownerId, { action: "authorize", confirmation: "DELETE", nonce: intent.nonce, googleIdToken: proof, receiptHash: receipt.hash }, controller.signal);
      if (generation.current === attempt) move(authorizationOutcome(response.status));
    } catch {
      if (generation.current === attempt) move("unknown");
    } finally {
      clearTimeout(timeout);
      if (generation.current === attempt) { request.current = null; setConfirmation(""); }
    }
  }

  const terminal = stage === "accepted" || stage === "unknown";
  return <>
    <button type="button" className="minimal-signout deletion-trigger" onClick={() => dialog.current?.showModal()}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></svg>
      <span>Delete account</span>
    </button>
    <dialog ref={dialog} className="deletion-dialog" aria-labelledby="deletion-title" onCancel={event => { event.preventDefault(); close(); }}>
      <div className="deletion-dialog-content">
        <h2 id="deletion-title">Delete your account</h2>
        {!terminal && <>
          <p className="deletion-warning">This is permanent and cannot be undone.</p>
          <p>Your Acadyra account, profile photo, personal subjects, attendance and timetable records will be removed. Shared academic catalogue data and your Google account will not be deleted.</p>
        </>}
        {stage === "review" && <>
          <label>Type DELETE to continue<input className="settings-field" value={confirmation} onChange={e => setConfirmation(e.target.value)} autoComplete="off" spellCheck={false} /></label>
          <button type="button" className="settings-secondary" disabled={confirmation !== "DELETE"} onClick={() => void start()}>Continue to Google verification</button>
        </>}
        {stage === "starting" && <p role="status">Preparing secure verification…</p>}
        {stage === "google" && <p>Sign in to the same Google account. Google must confirm a fresh sign-in after this request began. An existing Google session may not qualify. You can cancel at any time before submitting.</p>}
        <div ref={googleButton} className="deletion-google" hidden={stage !== "google"} />
        {stage === "confirm" && <>
          <p role="status">Google response received. The server will verify your identity and sign-in freshness when you submit.</p>
          <p>Save this private receipt before submitting. It lets you check removal after sign-out. Do not share it; Acadyra cannot recover it.</p>
          <code className="break-all select-all">{receipt?.receipt}</code>
          <label><input type="checkbox" checked={savedReceipt} onChange={e=>setSavedReceipt(e.target.checked)}/> I saved my private receipt.</label>
          <button type="button" className="deletion-final" disabled={confirmation !== "DELETE" || !receipt || !savedReceipt} onClick={() => void submit()}>Permanently delete my account</button>
        </>}
        {stage === "submitting" && <p role="status">Submitting deletion authorization… Do not submit again.</p>}
        {stage === "accepted" && <p role="status">Deletion request accepted for processing. Completion has not yet been verified.</p>}
        {stage === "unknown" && <p role="alert">We could not confirm whether the deletion request was accepted. Do not submit again. Contact support to check its status.</p>}
        {stage === "rejected" && <p role="alert">Authorization was not accepted. Verify that you used the same Google account and a recent sign-in. A new request may require waiting for the existing intent to expire.</p>}
        {stage === "expired" && <p role="alert">The verification window expired. Close this dialog and start again.</p>}
        {stage === "unavailable" && <p role="alert">Secure verification is unavailable. No deletion authorization was submitted. Try again after the current intent expires or contact support.</p>}
        {terminal ? <><p>Use your saved private receipt to check completion.</p><Link className="settings-secondary" href="/account-deletion-status" prefetch={false}>Check deletion status</Link><Link className="settings-secondary" href="/app" prefetch={false}>Return to Acadyra</Link><Link href="/contact" prefetch={false}>Contact support</Link><button type="button" className="settings-secondary" onClick={close}>Close</button></> : <button type="button" className="settings-secondary" disabled={stage === "submitting"} onClick={close}>Cancel</button>}
      </div>
    </dialog>
  </>;
}
