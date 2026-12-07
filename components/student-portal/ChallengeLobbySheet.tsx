"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Crown,
  Loader2,
  RefreshCw,
  Share2,
  Swords,
  Timer,
  Users,
  X,
  Zap,
} from "lucide-react";
import { fetchPeerChallengeByCode } from "@/lib/student-portal-data";
import type { CbtChallenge } from "@/types/student-portal";
import { useStudentPortal } from "./StudentPortalProvider";
import { useEscapeKey } from "./useEscapeKey";

export function ChallengeLobbySheet() {
  const {
    slug,
    cbtChallenges,
    activePeerInviteCode,
    setActivePeerInviteCode,
    setActivePeerPlayCode,
    upsertChallengeInState,
  } = useStudentPortal();

  const normalizedCode = activePeerInviteCode
    ? activePeerInviteCode.trim().toUpperCase()
    : "";

  const cached = normalizedCode
    ? cbtChallenges.find(
        (c) => c.inviteCode?.toUpperCase() === normalizedCode,
      ) ?? null
    : null;

  const [fetchedByCode, setFetchedByCode] = useState<
    Record<string, { challenge?: CbtChallenge; error?: string }>
  >({});
  const [manualRefreshing, setManualRefreshing] = useState(false);
  const [copied, setCopied] = useState(false);

  const close = () => {
    setActivePeerInviteCode(null);
  };

  useEscapeKey(Boolean(activePeerInviteCode), close);

  useEffect(() => {
    if (!normalizedCode || !slug) return;
    let cancelled = false;
    fetchPeerChallengeByCode(slug, normalizedCode)
      .then((fresh) => {
        if (!cancelled) {
          setFetchedByCode((prev) => ({
            ...prev,
            [normalizedCode]: { challenge: fresh },
          }));
          upsertChallengeInState(fresh);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setFetchedByCode((prev) => ({
            ...prev,
            [normalizedCode]: {
              error:
                err instanceof Error
                  ? err.message
                  : "Could not load this challenge room.",
            },
          }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [normalizedCode, slug, upsertChallengeInState]);

  if (!activePeerInviteCode) return null;

  const code = normalizedCode;
  const entryState = fetchedByCode[code];
  const challenge = cached ?? entryState?.challenge ?? null;
  const error = entryState?.error ?? null;
  const loading = manualRefreshing || (!challenge && !error);
  const origin = typeof window !== "undefined" ? window.location.origin : "https://hanoled.com";
  const shareUrl = `${origin}/challenge/${encodeURIComponent(code)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleNativeShare = async () => {
    const shareTitle = challenge?.title || "Hanoled CBT Challenge";
    const shareText = `Join my ${challenge?.examBoard ?? "WAEC"} CBT challenge on Hanoled! Code: ${code}`;
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await handleCopy();
  };

  const handleRefresh = async () => {
    setManualRefreshing(true);
    try {
      const fresh = await fetchPeerChallengeByCode(slug, code);
      setFetchedByCode((prev) => ({ ...prev, [code]: { challenge: fresh } }));
      upsertChallengeInState(fresh);
    } catch (err) {
      setFetchedByCode((prev) => ({
        ...prev,
        [code]: {
          error: err instanceof Error ? err.message : "Could not refresh room.",
        },
      }));
    } finally {
      setManualRefreshing(false);
    }
  };

  const maxCap = challenge?.maxParticipants ?? 0;
  const isFullForMe =
    Boolean(challenge) &&
    maxCap > 0 &&
    (challenge?.participants ?? 0) >= maxCap &&
    !challenge?.entered;

  const sortedBoard = challenge
    ? [...challenge.board].sort((a, b) => b.pts - a.pts)
    : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="peer-lobby-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      className="fixed inset-0 z-[72] flex items-end justify-center bg-[#171714]/60 p-2.5 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div className="portal-animate-sheet no-scrollbar max-h-[90dvh] w-full max-w-[490px] overflow-y-auto rounded-[28px] border-[1.5px] border-[#171714] bg-white p-4 shadow-2xl sm:p-5">
        {loading && !challenge && (
          <div className="space-y-3 py-8 text-center">
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#171714]" aria-hidden="true" />
            <p id="peer-lobby-title" className="font-display text-base font-bold text-[#171714]">
              Opening Challenge Room {code}…
            </p>
          </div>
        )}

        {error && !challenge && (
          <div className="space-y-4 py-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border-[1.5px] border-[#171714] bg-[#F9A8D4]">
              <AlertCircle className="h-5 w-5 text-[#171714]" aria-hidden="true" />
            </div>
            <div>
              <h3 id="peer-lobby-title" className="font-display text-lg font-bold text-[#171714]">
                Couldn&apos;t open room
              </h3>
              <p className="mt-1 text-xs text-[#171714]/70">{error}</p>
            </div>
            <button
              type="button"
              onClick={close}
              className="font-display min-h-11 w-full rounded-full bg-[#171714] py-3 text-xs font-bold text-white"
            >
              Close
            </button>
          </div>
        )}

        {challenge && (
          <div className="space-y-4">
            {/* Top Bar */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full border border-[#171714] bg-[#F5C518] px-3 py-0.5 text-[11px] font-bold text-[#171714]">
                  {challenge.examBoard ?? "WAEC"} • {code}
                </span>
                <span className="rounded-full bg-[#C4B5FD]/70 px-2.5 py-0.5 text-[10px] font-bold text-[#171714]">
                  {challenge.visibility === "school" ? "School Only" : "Cross-School Link"}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => void handleRefresh()}
                  aria-label="Refresh challenge scores"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-black/5 text-[#171714]"
                >
                  <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={close}
                  aria-label="Close challenge lobby"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-black/5 text-[#171714]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div>
              <h3
                id="peer-lobby-title"
                className="font-display text-xl font-bold leading-snug text-[#171714]"
              >
                {challenge.title}
              </h3>
              <p className="mt-0.5 text-xs font-medium text-[#171714]/70">
                Hosted by {challenge.creatorName || "Student"} ({challenge.creatorSchoolName || "Hanoled"}) •{" "}
                {(challenge.subjects ?? [challenge.subject]).join(", ")}
              </p>
            </div>

            {/* Room Stats Pills */}
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl border border-black/10 bg-[#FAFAF8] p-2.5 text-center">
                <Users className="mx-auto mb-1 h-4 w-4 text-[#171714]" aria-hidden="true" />
                <p className="font-display text-sm font-bold tabular-nums text-[#171714]">
                  {challenge.participants}/{maxCap > 0 ? maxCap : "∞"}
                </p>
                <p className="text-[10px] font-semibold text-[#171714]/65">Players</p>
              </div>
              <div className="rounded-2xl border border-black/10 bg-[#FAFAF8] p-2.5 text-center">
                <Timer className="mx-auto mb-1 h-4 w-4 text-[#171714]" aria-hidden="true" />
                <p className="font-display text-sm font-bold tabular-nums text-[#171714]">
                  {challenge.durationSeconds ?? 45}s
                </p>
                <p className="text-[10px] font-semibold text-[#171714]/65">Time Limit</p>
              </div>
              <div className="rounded-2xl border border-black/10 bg-[#FAFAF8] p-2.5 text-center">
                <Swords className="mx-auto mb-1 h-4 w-4 text-[#171714]" aria-hidden="true" />
                <p className="font-display text-sm font-bold tabular-nums text-[#171714]">
                  {challenge.questionsCount} Qs
                </p>
                <p className="text-[10px] font-semibold text-[#171714]/65">Locked Set</p>
              </div>
            </div>

            {/* Shareable Universal Invite Link */}
            <div className="space-y-2 rounded-2xl border-[1.5px] border-[#171714] bg-[#ECE9FC]/60 p-3">
              <p className="font-display text-[11px] font-bold uppercase tracking-wider text-[#171714]/75">
                Invite Friends Link
              </p>
              <div className="flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded-xl border border-black/10 bg-white px-2.5 py-2 text-xs font-semibold text-[#171714]">
                  {shareUrl}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="font-display inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full border-[1.5px] border-[#171714] bg-white px-3 text-xs font-bold text-[#171714] transition active:scale-95"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void handleNativeShare()}
                  aria-label="Share invite link"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#171714] bg-[#F5C518] text-[#171714] transition active:scale-95"
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Head-to-Head Leaderboard */}
            <div className="space-y-2">
              <p className="font-display text-xs font-bold uppercase tracking-wider text-[#171714]/70">
                Live Room Leaderboard
              </p>
              {sortedBoard.length > 0 ? (
                <div className="space-y-1.5">
                  {sortedBoard.map((entry, idx) => (
                    <div
                      key={entry.id}
                      className={`flex items-center justify-between rounded-2xl border-[1.5px] p-2.5 ${
                        entry.isMe
                          ? "border-[#171714] bg-[#F5C518]/30"
                          : "border-black/15 bg-white"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="font-display flex w-6 items-center justify-center text-xs font-bold text-[#171714]">
                          {idx === 0 && entry.pts > 0 ? (
                            <Crown className="h-4 w-4 fill-[#F5C518] text-[#171714]" aria-hidden="true" />
                          ) : (
                            `#${idx + 1}`
                          )}
                        </span>
                        <span
                          className={`font-display flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#171714] text-[10px] font-bold ${entry.avatarBgClass} ${
                            entry.avatarBgClass === "bg-[#171714]" ? "text-[#F5C518]" : "text-[#171714]"
                          }`}
                        >
                          {entry.initials}
                        </span>
                        <div className="min-w-0">
                          <p className="font-display truncate text-xs font-bold text-[#171714]">
                            {entry.name}
                            {entry.isMe && (
                              <span className="ml-1 rounded-full bg-[#171714] px-1.5 py-0.5 text-[9px] text-[#F5C518]">
                                YOU
                              </span>
                            )}
                          </p>
                          <p className="truncate text-[10px] text-[#171714]/65">
                            {entry.school} • {entry.classBadge}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 pl-2 text-right tabular-nums">
                        <p className="font-display text-sm font-bold text-[#171714]">
                          {entry.pts > 0 ? `${entry.pts} pts` : "Waiting"}
                        </p>
                        {entry.pts > 0 && (
                          <p className="text-[10px] font-semibold text-[#171714]/65">
                            {entry.acc}% • {entry.speed}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-2xl border border-dashed border-black/20 p-4 text-center text-xs text-[#171714]/70">
                  Be the first to lock in a score on this challenge!
                </p>
              )}
            </div>

            {/* Play Action */}
            {isFullForMe ? (
              <div className="rounded-2xl border border-[#E11D48]/30 bg-[#F9A8D4]/30 p-3 text-center text-xs font-bold text-[#171714]">
                This room is full ({challenge.participants}/{maxCap} players). Ask your friend to create a bigger room!
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setActivePeerInviteCode(null);
                  setActivePeerPlayCode(code);
                }}
                className="font-display flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#171714] py-3.5 text-sm font-bold text-white transition active:scale-95"
              >
                <Zap className="h-4 w-4 fill-[#F5C518] text-[#F5C518]" aria-hidden="true" />
                <span>{challenge.entered ? "Play My Turn / Beat Score" : "Join & Play Challenge"}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
