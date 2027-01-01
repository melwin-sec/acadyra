"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type ChangeEvent } from "react";
import { loadPhoto, photoDataUrl, preparePhoto, requestPhoto, type PhotoView } from "./avatar-client";
import { PHOTO_TYPES } from "./avatar-contract";

type Draft = { blob: Blob; src: string };
type Pending = "prepare" | "save" | "remove" | null;
type Feedback = { kind: "error" | "success"; text: string; check?: boolean };

export function ProfileAvatarEditor({ ownerId, initial, children, readOnly = false }: { ownerId: string; initial: string; children: ReactNode; readOnly?: boolean }) {
  const [view, setView] = useState<PhotoView>({ kind: "loading" });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [reload, setReload] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const choose = useRef<HTMLButtonElement>(null);
  const scope = useRef<AbortController | null>(null);
  const operation = useRef(false);
  const returnFocus = useRef(false);
  const save = useRef<HTMLButtonElement>(null);
  const remove = useRef<HTMLButtonElement>(null);

  // Activity retains hidden routes. Reset private photo and draft state
  // before the retained route becomes visible again.
  useLayoutEffect(() => () => {
    scope.current?.abort();
    setView({ kind: "loading" });
    setDraft(null);
    setConfirmRemove(false);
    setFeedback(null);
    setPending(null);
    returnFocus.current = false;
  }, [ownerId]);

  useEffect(() => {
    const controller = new AbortController();
    scope.current = controller;
    operation.current = false;
    // Re-check on each mounted/visible route; no photo is held in a shared cache.
    void loadPhoto(ownerId, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setView(result);
      setDraft(null);
      setConfirmRemove(false);
      setPending(null);
    });
    const hide = () => {
      controller.abort();
      setView({ kind: "loading" });
      setDraft(null);
      setConfirmRemove(false);
      setFeedback(null);
      setPending(null);
    };
    const restore = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      hide();
      setReload(value => value + 1);
    };
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", restore);
    return () => {
      controller.abort();
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", restore);
    };
  }, [ownerId, reload]);

  useEffect(() => {
    if (pending) return;
    if (returnFocus.current) {
      returnFocus.current = false;
      choose.current?.focus();
    } else if (draft) save.current?.focus();
    else if (confirmRemove) remove.current?.focus();
  }, [draft, confirmRemove, pending]);

  function start(kind: NonNullable<Pending>): AbortSignal | null {
    const signal = scope.current?.signal;
    if (!signal || signal.aborted || operation.current) return null;
    operation.current = true;
    setPending(kind);
    setFeedback(null);
    return signal;
  }
  function finish(signal: AbortSignal) {
    if (signal.aborted) return;
    operation.current = false;
    setPending(null);
  }
  function retry() {
    setFeedback(null);
    setDraft(null);
    setConfirmRemove(false);
    setView({ kind: "loading" });
    setReload(value => value + 1);
  }
  function cancelPreview() {
    returnFocus.current = true;
    setDraft(null);
    setFeedback(null);
  }
  function cancelRemoval() {
    returnFocus.current = true;
    setConfirmRemove(false);
    setFeedback(null);
  }
  async function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    const signal = start("prepare");
    if (!signal) return;
    setConfirmRemove(false);
    setDraft(null);
    try {
      const blob = await preparePhoto(file);
      const src = await photoDataUrl(blob);
      if (!signal.aborted) setDraft({ blob, src });
    } catch (error) {
      if (!signal.aborted) setFeedback({ kind: "error", text: error instanceof Error ? error.message : "Unable to prepare photo." });
    } finally {
      finish(signal);
    }
  }
  async function mutate(method: "POST" | "DELETE") {
    if (method === "POST" && !draft) return;
    if (method === "DELETE" && !confirmRemove) return;
    const signal = start(method === "POST" ? "save" : "remove");
    if (!signal) return;
    const saved = method === "POST";
    try {
      const response = await requestPhoto(ownerId, method, signal, saved ? draft?.blob : undefined);
      if (signal.aborted) return;
      if (response.status === 401 || response.status === 409) {
        setView({ kind: "session" });
        setDraft(null);
        setConfirmRemove(false);
        return;
      }
      if (response.status !== 204) {
        setFeedback({ kind: "error", text: response.status === 429 ? "Photo service is busy. Try again shortly." : saved ? "Could not save photo. Try again." : "Could not remove photo. Try again.", check: true });
        return;
      }
      setDraft(null);
      setConfirmRemove(false);
      const result = await loadPhoto(ownerId, signal);
      if (signal.aborted) return;
      setView(result);
      const confirmed = saved ? result.kind === "ready" : result.kind === "missing";
      returnFocus.current = confirmed;
      setFeedback({ kind: confirmed ? "success" : "error", check: !confirmed, text: confirmed
        ? saved ? "Photo saved." : "Photo removed."
        : "Change submitted, but could not confirm the photo. Check again." });
    } catch {
      if (!signal.aborted) setFeedback({ kind: "error", text: "Could not confirm the change. Check again before retrying.", check: true });
    } finally {
      finish(signal);
    }
  }

  const canEdit = view.kind === "ready" || view.kind === "missing" || view.kind === "invalid";
  const hasPhoto = view.kind === "ready" || view.kind === "invalid";
  const busy = pending !== null;
  const blocked = busy || draft !== null || confirmRemove;
  return (
    <div className="profile-photo-editor" data-account-dirty={!readOnly && (draft !== null || confirmRemove || pending === "prepare") ? "true" : undefined} data-account-saving={!readOnly && (pending === "save" || pending === "remove") ? "true" : undefined} role="group" aria-label="Profile photo">
      <div className="profile-photo-row">
        <div className="profile-photo-face">
          {view.kind === "ready"
            ? <Image src={view.src} alt="Profile photo" width={96} height={96} unoptimized onError={() => setView({ kind: "invalid" })} />
            : <span data-testid="profile-initial" aria-hidden="true">{initial}</span>}
        </div>
        {children}
      </div>
      {!readOnly && <>
      <input ref={input} type="file" accept={PHOTO_TYPES.join(",")} aria-label="Choose profile photo" hidden disabled={!canEdit || blocked} onChange={selectFile} />
      <div className="profile-photo-actions">
        {canEdit && <button ref={choose} type="button" className="photo-action" disabled={blocked} onClick={() => input.current?.click()}>
          <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h4l2-3h4l2 3h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="14" r="4"/></svg>
          {hasPhoto ? "Change photo" : "Add photo"}
        </button>}
        {hasPhoto && <button type="button" className="photo-action photo-remove" disabled={blocked} onClick={() => { setFeedback(null); setConfirmRemove(true); }}>Remove photo</button>}
        {(view.kind === "unavailable" || (feedback?.check && view.kind !== "session")) && <button type="button" className="photo-action" disabled={busy} onClick={retry}>Retry photo</button>}
      </div>
      {draft && <section className="profile-photo-preview" aria-label="Photo preview">
        <Image className="photo-preview-image" src={draft.src} alt="New photo preview" width={96} height={96} unoptimized />
        <div className="photo-preview-copy"><h2>Photo preview</h2><p className="settings-muted">Only the square crop will be saved.</p>
          <div className="profile-photo-actions">
            <button ref={save} type="button" className="photo-action photo-primary" disabled={busy} onClick={() => void mutate("POST")}>Save photo</button>
            <button type="button" className="photo-action" disabled={busy} onClick={cancelPreview}>Cancel preview</button>
          </div>
        </div>
      </section>}
      {confirmRemove && <section className="profile-photo-confirm" aria-label="Confirm photo removal">
        <p>Remove your profile photo? Your initial will be shown instead.</p>
        <div className="profile-photo-actions">
          <button ref={remove} type="button" className="photo-action photo-remove" disabled={busy} onClick={() => void mutate("DELETE")}>Confirm removal</button>
          <button type="button" className="photo-action" disabled={busy} onClick={cancelRemoval}>Cancel removal</button>
        </div>
      </section>}
      </>}
      {readOnly && view.kind === "unavailable" && <button type="button" className="photo-action photo-readonly-retry" onClick={retry}>Retry photo</button>}
      <p role="status" className="photo-status">{pending === "prepare" ? "Preparing photo…" : pending === "save" ? "Saving photo…" : pending === "remove" ? "Removing photo…" : view.kind === "loading" ? "Checking photo…" : feedback?.kind === "success" ? feedback.text : ""}</p>
      {view.kind === "invalid" && <p role="alert" className="photo-error">Your photo is unreadable.</p>}
      {view.kind === "unavailable" && <p role="alert" className="photo-error">Photo unavailable. Try again.</p>}
      {view.kind === "session" && <p role="alert" className="photo-error">Your session changed. Reopen Profile to continue.</p>}
      {feedback?.kind === "error" && <p role="alert" className="photo-error">{feedback.text}</p>}
    </div>
  );
}
