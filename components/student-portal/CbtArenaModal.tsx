"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AlertCircle, Loader2, Trophy, X } from "lucide-react";
import {
  forfeitRankedChallenge,
  openRankedChallenge,
  submitRankedChallenge,
} from "@/lib/student-portal-data";
import type { CbtAttemptResult, RankedChallengeRound } from "@/types/student-portal";
import { CbtArenaTimer } from "./CbtArenaTimer";
import { useStudentPortal } from "./StudentPortalProvider";

type ActiveRound = Exclude<RankedChallengeRound, { result: CbtAttemptResult }>;
type Answers = Array<{ questionId: string; selectedIndex: number }>;

function draftKey(attemptId: string): string {
  return `student-portal:ranked-answers:${attemptId}`;
}

function readDraft(round: ActiveRound): Answers {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(draftKey(round.attemptId)) ?? "[]");
    if (!Array.isArray(stored)) return [];
    const valid: Answers = [];
    for (const [index, question] of round.questions.entries()) {
      const entry = stored[index];
      if (entry?.questionId !== question.id ||
          !Number.isInteger(entry.selectedIndex) ||
          entry.selectedIndex < 0 || entry.selectedIndex >= question.options.length) break;
      valid.push({ questionId: question.id, selectedIndex: entry.selectedIndex });
    }
    return valid;
  } catch {
    return [];
  }
}

function updateDraft(attemptId: string, answers: Answers | null) {
  try {
    if (answers) sessionStorage.setItem(draftKey(attemptId), JSON.stringify(answers));
    else sessionStorage.removeItem(draftKey(attemptId));
  } catch {
    // The active browser session keeps answers in memory if storage is unavailable.
  }
}

function message(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function CbtArenaModal() {
  const {
    slug,
    activeCbtArenaChallengeId,
    setActiveCbtArenaChallengeId,
    activePeerPlayCode,
    setActivePeerPlayCode,
    setActivePeerInviteCode,
    setSelectedBoardChallengeId,
    upsertChallengeInState,
    syncProfileFromServer,
    recordCbtAttemptResult,
    triggerConfetti,
    showFloatingXp,
    navigateToTab,
  } = useStudentPortal();

  const reference = useMemo(
    () => activePeerPlayCode ? { code: activePeerPlayCode }
      : activeCbtArenaChallengeId ? { challengeId: activeCbtArenaChallengeId } : null,
    [activeCbtArenaChallengeId, activePeerPlayCode],
  );

  const [round, setRound] = useState<ActiveRound | null>(null);
  const [deadline, setDeadline] = useState(0);
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<CbtAttemptResult | null>(null);
  const [startError, setStartError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForfeitConfirm, setShowForfeitConfirm] = useState(false);
  const [forfeiting, setForfeiting] = useState(false);
  const [diagramFailedIds, setDiagramFailedIds] = useState<Set<string>>(() => new Set());
  const [startVersion, setStartVersion] = useState(0);
  const answers = useRef<Answers>([]);
  const savingRef = useRef(false);
  const pushedHistoryGuardRef = useRef(false);

  useEffect(() => {
    if (!reference) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]);
    const pending = setTimeout(() => {
      void openRankedChallenge(slug, reference, signal).then((response) => {
        if (controller.signal.aborted) return;
        upsertChallengeInState(response.challenge);
        if ("result" in response) {
          setResult(response.result);
          recordCbtAttemptResult(response.result);
          return;
        }
        answers.current = readDraft(response);
        setIndex(answers.current.length);
        setDeadline(performance.now() + Math.max(0, response.expiresAt - response.serverNow));
        setRound(response);
      }).catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setStartError(message(error, "Could not open the round. Try again."));
        }
      }).finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    }, 0);
    return () => {
      clearTimeout(pending);
      controller.abort();
    };
  }, [recordCbtAttemptResult, reference, slug, startVersion, upsertChallengeInState]);

  const isChallengeActive = Boolean(reference && round && !result && !saving);

  function close(returnToLobby = false) {
    if (savingRef.current || forfeiting) return;
    setShowForfeitConfirm(false);
    setActiveCbtArenaChallengeId(null);
    setActivePeerPlayCode(null);
    if (returnToLobby && activePeerPlayCode) setActivePeerInviteCode(activePeerPlayCode);
  }

  function requestExit(returnToLobby = false) {
    if (isChallengeActive) {
      setShowForfeitConfirm(true);
      return;
    }
    close(returnToLobby);
  }

  async function confirmForfeit() {
    if (!round || !reference || result || savingRef.current || forfeiting) return;
    savingRef.current = true;
    setForfeiting(true);
    setSaveError("");
    try {
      const forfeited = await forfeitRankedChallenge(slug, reference, round.sessionToken);
      updateDraft(round.attemptId, null);
      setShowForfeitConfirm(false);
      setResult(forfeited.result);
      upsertChallengeInState(forfeited.challenge);
      syncProfileFromServer(forfeited.profile);
      recordCbtAttemptResult(forfeited.result);
    } catch (error) {
      setSaveError(message(error, "Could not forfeit the challenge. Try again."));
    } finally {
      savingRef.current = false;
      setForfeiting(false);
    }
  }

  // Prevent browser Back button / tab close while challenge round is active.
  useEffect(() => {
    if (!isChallengeActive) {
      pushedHistoryGuardRef.current = false;
      return;
    }
    if (!pushedHistoryGuardRef.current) {
      window.history.pushState({ hanoledChallengeGuard: true }, "");
      pushedHistoryGuardRef.current = true;
    }
    const onPopState = () => {
      window.history.pushState({ hanoledChallengeGuard: true }, "");
      setShowForfeitConfirm(true);
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("popstate", onPopState);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [isChallengeActive]);

  async function save() {
    if (!round || !reference || result || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError("");
    try {
      const committed = await submitRankedChallenge(slug, reference, {
        sessionToken: round.sessionToken,
        answers: answers.current,
      });
      updateDraft(round.attemptId, null);
      setResult(committed.result);
      upsertChallengeInState(committed.challenge);
      syncProfileFromServer(committed.profile);
      recordCbtAttemptResult(committed.result);
      if (committed.xpEarned > 0) {
        showFloatingXp(`+${committed.xpEarned} XP`);
        triggerConfetti(35);
      }
    } catch (error) {
      setSaveError(message(error, "Could not confirm your score."));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const question = round?.questions[index];

  function answer(selectedIndex: number, tappedAt: number) {
    if (!round || !question || savingRef.current || result || saveError || answers.current.length !== index) return;
    if (tappedAt >= deadline) {
      void save();
      return;
    }
    answers.current.push({ questionId: question.id, selectedIndex });
    updateDraft(round.attemptId, answers.current);
    setIndex(answers.current.length);
    if (answers.current.length >= round.questions.length) void save();
  }

  function viewScores() {
    if (activePeerPlayCode) {
      close(true);
    } else if (activeCbtArenaChallengeId) {
      setSelectedBoardChallengeId(activeCbtArenaChallengeId);
      close();
      navigateToTab("ranks", "boards");
    }
  }

  if (!reference) return null;
  const title = result
    ? result.disqualified
      ? "Challenge forfeited"
      : "Score saved"
    : round?.challenge.title || "CBT challenge";
  const primary = "min-h-11 rounded-full bg-[#171714] px-5 py-2.5 text-sm font-bold text-white outline-offset-4 focus-visible:outline-2 focus-visible:outline-[#171714]";

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) requestExit(true); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[96] bg-[#171714]/60" />
        <Dialog.Content
          aria-describedby={undefined}
          onPointerDownOutside={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => {
            if (savingRef.current || forfeiting || isChallengeActive) {
              event.preventDefault();
              if (isChallengeActive) setShowForfeitConfirm(true);
            }
          }}
          className="student-portal fixed inset-x-2.5 bottom-2.5 z-[97] max-h-[calc(100dvh-1.25rem)] overflow-y-auto overscroll-contain rounded-[28px] border-[1.5px] border-[#171714] bg-[#FAFAF8] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[min(calc(100vw-2rem),560px)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:p-5"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <Dialog.Title className="font-display text-xl font-bold leading-tight text-[#171714]">
                {title}
              </Dialog.Title>
              <button
                type="button"
                aria-label="Close arena"
                disabled={saving || forfeiting}
                onClick={() => requestExit(true)}
                className="flex size-11 shrink-0 items-center justify-center rounded-full bg-black/5 text-[#171714] outline-offset-2 focus-visible:outline-2 disabled:opacity-50"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            {showForfeitConfirm && isChallengeActive && (
              <div
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="forfeit-warning-title"
                className="rounded-2xl border-[1.5px] border-[#E11D48] bg-[#FFF1F2] p-4"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 size-5 shrink-0 text-[#BE123C]" aria-hidden="true" />
                  <div className="min-w-0">
                    <h4 id="forfeit-warning-title" className="font-display text-sm font-bold text-[#881337]">
                      You are about to forfeit this challenge
                    </h4>
                    <p className="mt-1 text-xs text-[#9F1239]">
                      Going back or leaving now will disqualify you from this challenge with 0 points.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={forfeiting}
                        onClick={() => setShowForfeitConfirm(false)}
                        className="font-display min-h-10 rounded-full border-[1.5px] border-[#171714] bg-white px-4 text-xs font-bold text-[#171714] transition active:scale-95"
                      >
                        Stay in Challenge
                      </button>
                      <button
                        type="button"
                        disabled={forfeiting}
                        onClick={() => void confirmForfeit()}
                        className="font-display min-h-10 rounded-full bg-[#E11D48] px-4 text-xs font-bold text-white transition active:scale-95 disabled:opacity-60"
                      >
                        {forfeiting ? "Disqualifying…" : "Forfeit & Disqualify"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {loading && (
              <p role="status" className="flex items-center gap-2 py-5 text-sm font-semibold">
                <Loader2 className="size-5 motion-safe:animate-spin" aria-hidden="true" />
                Opening ranked turn…
              </p>
            )}

            {startError && (
              <div className="space-y-3">
                <p role="alert" className="flex gap-2 rounded-2xl bg-[#F9A8D4]/40 p-3 text-sm font-semibold">
                  <AlertCircle className="size-5 shrink-0" aria-hidden="true" />{startError}
                </p>
                <button type="button" className={primary} onClick={() => {
                  setLoading(true);
                  setStartError("");
                  setStartVersion((value) => value + 1);
                }}>Retry opening round</button>
              </div>
            )}

            {round && !result && !saving && !saveError && (
              <div className="space-y-4">
                <CbtArenaTimer deadline={deadline} onExpire={() => void save()} />
                {question ? (
                  <fieldset className="space-y-2">
                    <legend className="w-full pb-2">
                      <span className="mb-1 block text-xs font-semibold tabular-nums text-[#171714]/75">
                        Question {index + 1} of {round.questions.length}
                      </span>
                      <span className="block text-base font-bold leading-snug">{question.prompt}</span>
                      {question.diagramUrl && !diagramFailedIds.has(question.id) && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={question.diagramUrl}
                          alt={`Diagram for question ${index + 1}`}
                          loading="eager"
                          onError={() => {
                            setDiagramFailedIds((prev) => {
                              const next = new Set(prev);
                              next.add(question.id);
                              return next;
                            });
                          }}
                          className="mt-3 max-h-48 w-full rounded-xl border border-black/10 bg-white object-contain p-1.5"
                        />
                      )}
                      {question.diagramUrl && diagramFailedIds.has(question.id) && (
                        <span className="mt-3 flex items-center gap-2 rounded-xl border border-[#171714]/20 bg-[#FEF3C7] px-3 py-2 text-xs font-semibold text-[#171714]">
                          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                          <span>Diagram could not load right now.</span>
                        </span>
                      )}
                    </legend>
                    {question.options.map((option, position) => (
                      <button
                        type="button"
                        key={position}
                        onClick={(event) => answer(position, event.timeStamp)}
                        className="flex min-h-11 w-full items-center gap-3 rounded-2xl border border-[#171714]/25 bg-white px-3 py-2.5 text-left text-sm font-semibold text-[#171714] transition-colors hover:border-[#171714] hover:bg-[#ECE9FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171714] active:bg-[#C4B5FD]"
                      >
                        <span className="font-display flex size-7 shrink-0 items-center justify-center rounded-lg bg-[#ECE9FC]">
                          {String.fromCharCode(65 + position)}
                        </span>
                        <span className="min-w-0 break-words">{option}</span>
                      </button>
                    ))}
                  </fieldset>
                ) : (
                  <button type="button" className={primary} onClick={() => void save()}>Submit answers</button>
                )}
              </div>
            )}

            {saving && (
              <p role="status" className="flex items-center gap-2 rounded-2xl bg-[#ECE9FC] p-3 text-sm font-semibold">
                <Loader2 className="size-5 motion-safe:animate-spin" aria-hidden="true" />
                Saving your score…
              </p>
            )}

            {saveError && (
              <div className="space-y-3">
                <p role="alert" className="rounded-2xl bg-[#F9A8D4]/40 p-3 text-sm font-semibold">
                  {saveError} Your answers are kept in this tab.
                </p>
                <button type="button" className={primary} onClick={() => void save()}>Retry saving score</button>
              </div>
            )}

            {result && (
              <div className="space-y-4">
                <div
                  role="status"
                  className={`flex items-center gap-3 rounded-2xl p-3 ${
                    result.disqualified ? "bg-[#FEE2E2] text-[#991B1B]" : "bg-[#ECE9FC]"
                  }`}
                >
                  {result.disqualified ? (
                    <AlertCircle className="size-6 shrink-0" aria-hidden="true" />
                  ) : (
                    <Trophy className="size-6 shrink-0" aria-hidden="true" />
                  )}
                  <p className="text-sm font-semibold">
                    {result.disqualified
                      ? "Disqualified — you left the challenge before finishing (0 pts)."
                      : `${result.correctCount}/${result.totalQuestions} correct · ${result.accuracy}% accuracy`}
                  </p>
                </div>
                <dl className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[#171714] p-3 text-[#F5C518]">
                    <dt className="text-xs font-semibold">CBT points</dt>
                    <dd className="font-display text-xl font-bold tabular-nums">{result.totalPts}</dd>
                  </div>
                  <div className="rounded-2xl border border-[#171714]/25 bg-white p-3">
                    <dt className="text-xs font-semibold">Average time</dt>
                    <dd className="font-display text-xl font-bold tabular-nums">{result.avgSpeed}</dd>
                  </div>
                </dl>
                <button type="button" onClick={viewScores} className={`w-full ${primary}`}>
                  {activePeerPlayCode ? "View room standings" : "View CBT leaderboard"}
                </button>
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
