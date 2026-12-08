"use client";

import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Copy, Loader2, RefreshCw, Share2, X } from "lucide-react";
import type { ApiFetchError } from "@/lib/api";
import { fetchChallengeBoard } from "@/lib/student-portal-data";
import type { CbtChallenge } from "@/types/student-portal";
import { useStudentPortal } from "./StudentPortalProvider";

const REFRESH_MS = 10_000;
const MAX_AUTOMATIC_CHECKS = 30;
const MAX_REFRESH_FAILURES = 3;

function isFinal(room: CbtChallenge): boolean {
  return room.status === "closed" || room.status === "completed" ||
    ((room.maxParticipants ?? 0) > 0 && room.participants === room.maxParticipants &&
      room.board.length === room.participants && room.board.every((entry) => entry.played));
}

export function ChallengeLobbySheet() {
  const {
    slug, cbtChallenges, activePeerInviteCode, setActivePeerInviteCode,
    setActivePeerPlayCode, upsertChallengeInState,
  } = useStudentPortal();
  const code = activePeerInviteCode?.trim().toUpperCase() ?? "";
  const room = cbtChallenges.find((item) => item.inviteCode === code && item.boardLoaded !== false);
  const [refreshing, setRefreshing] = useState(false);
  const [roomError, setRoomError] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const linkField = useRef<HTMLInputElement>(null);
  const manualRefresh = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!code) return;
    let disposed = false;
    let terminal = false;
    let checks = 0;
    let failures = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let request: AbortController | undefined;

    const canCheck = () => !disposed && !document.hidden && navigator.onLine;

    async function refresh(manual: boolean) {
      if (request || !canCheck() || (!manual && (terminal || checks >= MAX_AUTOMATIC_CHECKS))) return;
      clearTimeout(timer);
      const controller = new AbortController();
      request = controller;
      setRefreshing(true);
      if (!manual) checks += 1;

      try {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(7_000)]);
        const next = await fetchChallengeBoard(slug, { code }, signal);
        if (disposed || controller.signal.aborted) return;
        failures = 0;
        terminal = isFinal(next);
        setRoomError("");
        upsertChallengeInState(next);
      } catch (error) {
        if (disposed || controller.signal.aborted) return;
        const status = (error as ApiFetchError).status;
        failures += 1;
        terminal = status === 401 || status === 403 || status === 404 || status === 410 ||
          failures >= MAX_REFRESH_FAILURES;
        if (manual || terminal) {
          setRoomError(error instanceof Error ? error.message : "Standings could not refresh. Try again.");
        } else {
          setRoomError("Standings refresh delayed. Trying again…");
        }
      } finally {
        if (request === controller) request = undefined;
        if (!disposed) setRefreshing(false);
        if (canCheck() && !terminal && checks < MAX_AUTOMATIC_CHECKS) {
          timer = setTimeout(() => void refresh(false), Math.min(30_000, REFRESH_MS * 2 ** failures));
        }
      }
    }

    function onConnectionChange() {
      clearTimeout(timer);
      if (canCheck()) void refresh(false);
      else request?.abort();
    }

    manualRefresh.current = () => {
      if (!navigator.onLine) {
        setRoomError("You’re offline. Reconnect to refresh standings.");
        return;
      }
      void refresh(true);
    };
    document.addEventListener("visibilitychange", onConnectionChange);
    window.addEventListener("online", onConnectionChange);
    window.addEventListener("offline", onConnectionChange);
    const initial = setTimeout(onConnectionChange, 0);
    return () => {
      disposed = true;
      request?.abort();
      clearTimeout(initial);
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onConnectionChange);
      window.removeEventListener("online", onConnectionChange);
      window.removeEventListener("offline", onConnectionChange);
      manualRefresh.current = null;
    };
  }, [code, slug, upsertChallengeInState]);

  if (!code) return null;

  const shareUrl = `${typeof window === "undefined" ? "https://hanoled.com" : window.location.origin}/challenge/${encodeURIComponent(code)}`;
  const roomIsFull = room?.status === "full" && !room.entered;
  const roomIsClosed = room?.status === "closed" || room?.status === "completed";
  const played = (room?.myAttemptsCount ?? 0) > 0;
  const iconButton = "flex size-11 shrink-0 items-center justify-center rounded-full bg-black/5 text-[#171714] outline-offset-2 focus-visible:outline-2 disabled:opacity-50";

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopyStatus("Link copied.");
    } catch {
      linkField.current?.focus();
      linkField.current?.select();
      setCopyStatus("Link selected. Copy it from the field.");
    }
  }

  async function shareInvite() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: room?.title ?? "Hanoled challenge", url: shareUrl });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    await copyInvite();
  }

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) setActivePeerInviteCode(null); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[96] bg-[#171714]/60" />
        <Dialog.Content
          aria-describedby={undefined}
          className="student-portal fixed inset-x-2.5 bottom-2.5 z-[97] max-h-[calc(100dvh-1.25rem)] overflow-y-auto overscroll-contain rounded-[28px] border-[1.5px] border-[#171714] bg-[#FAFAF8] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[min(calc(100vw-2rem),490px)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:p-5"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Dialog.Title className="font-display break-words text-xl font-bold leading-tight">
                  {room?.title ?? "Challenge room"}
                </Dialog.Title>
                {room && (
                  <p className="mt-1 text-sm font-medium text-[#171714]/75">
                    {(room.subjects ?? [room.subject]).join(", ")} · {room.examBoard}
                  </p>
                )}
              </div>
              <div className="flex gap-1.5">
                <button type="button" className={iconButton} aria-label="Refresh standings" aria-busy={refreshing}
                  disabled={refreshing} onClick={() => manualRefresh.current?.()}>
                  <RefreshCw className={`size-4 ${refreshing ? "motion-safe:animate-spin" : ""}`} aria-hidden="true" />
                </button>
                <Dialog.Close className={iconButton} aria-label="Close challenge room">
                  <X className="size-4" aria-hidden="true" />
                </Dialog.Close>
              </div>
            </div>

            {!room && !roomError && (
              <p role="status" className="flex items-center gap-2 py-5 text-sm font-semibold">
                <Loader2 className="size-5 motion-safe:animate-spin" aria-hidden="true" /> Opening room…
              </p>
            )}
            {roomError && <p role="status" className="rounded-xl bg-[#F9A8D4]/40 p-3 text-sm font-semibold">{roomError}</p>}

            {room && (
              <>
                <p className="rounded-xl border border-[#171714]/15 bg-white px-3 py-2 text-sm font-semibold tabular-nums">
                  {room.participants}{room.maxParticipants ? `/${room.maxParticipants}` : ""} players ·{" "}
                  {room.questionsCount} questions · {room.durationSeconds} seconds
                </p>

                <div>
                  <label htmlFor="peer-invite-link" className="mb-1 block text-sm font-bold">Invite link</label>
                  <div className="flex items-center gap-1.5">
                    <input id="peer-invite-link" ref={linkField} readOnly value={shareUrl}
                      onFocus={(event) => event.currentTarget.select()}
                      className="min-h-11 min-w-0 flex-1 rounded-xl border border-[#171714]/25 bg-white px-3 text-xs font-semibold outline-offset-2 focus-visible:outline-2" />
                    <button type="button" className={iconButton} aria-label="Copy invite link" onClick={() => void copyInvite()}>
                      <Copy className="size-4" aria-hidden="true" />
                    </button>
                    <button type="button" className={iconButton} aria-label="Share invite link" onClick={() => void shareInvite()}>
                      <Share2 className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                  {copyStatus && <p role="status" className="mt-1 text-xs font-semibold">{copyStatus}</p>}
                </div>

                <section aria-labelledby="room-standings-title" className="space-y-2">
                  <h3 id="room-standings-title" className="font-display text-base font-bold">Room standings</h3>
                  {room.board.length === 0 ? <p className="text-sm text-[#171714]/75">Waiting for players to join.</p> : (
                    <ol className="max-h-72 space-y-1.5 overflow-y-auto overscroll-contain">
                      {room.board.map((entry) => (
                        <li key={entry.id} className={`flex min-w-0 items-center gap-3 rounded-xl border border-[#171714]/20 px-3 py-2 ${entry.isMe ? "bg-[#F5C518]/20" : "bg-white"}`}>
                          <span className="w-5 shrink-0 text-sm font-bold tabular-nums">{entry.rank ?? "–"}</span>
                          <div className="min-w-0 flex-1">
                            <p className="break-words text-sm font-bold">{entry.name}{entry.isMe && " (you)"}</p>
                            <p className="break-words text-xs text-[#171714]/75">{entry.school}</p>
                          </div>
                          <span className="shrink-0 text-sm font-bold tabular-nums">{entry.played ? `${entry.pts} pts` : "Joined"}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>

                {played ? (
                  <p className="rounded-xl bg-[#86EFAC]/45 p-3 text-sm font-semibold">Your ranked turn is saved.</p>
                ) : roomIsClosed || roomIsFull ? (
                  <p className="rounded-xl bg-[#ECE9FC] p-3 text-sm font-semibold">
                    {roomIsClosed ? "This room has closed." : "This room is full."}
                  </p>
                ) : (
                  <button type="button" onClick={() => {
                    setActivePeerInviteCode(null);
                    setActivePeerPlayCode(code);
                  }} className="min-h-11 w-full rounded-full bg-[#171714] px-4 py-2.5 text-sm font-bold text-white outline-offset-4 focus-visible:outline-2 focus-visible:outline-[#171714]">
                    {room.entered ? "Open ranked turn" : "Join and play"}
                  </button>
                )}
              </>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
