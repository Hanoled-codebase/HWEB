"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Loader2, RotateCcw, Trophy, X } from "lucide-react";
import type { CbtAttemptResult, SanitizedQuestion } from "@/types/student-portal";
import { CbtArenaTimer } from "./CbtArenaTimer";
import { useStudentPortal } from "./StudentPortalProvider";
import { useEscapeKey } from "./useEscapeKey";

interface StartCbtResponse {
  source: "hqb" | "local-hqb" | "fallback";
  challengeId: string;
  sessionToken: string;
  serverStartedAt: number;
  durationSeconds: number;
  questions: SanitizedQuestion[];
}

interface AnswerSelection {
  questionId: string;
  selectedIndex: number;
}

const LETTERS = ["A", "B", "C", "D", "E"] as const;

export function CbtArenaModal() {
  const {
    cbtChallenges,
    activeCbtArenaChallengeId,
    setActiveCbtArenaChallengeId,
    setSelectedBoardChallengeId,
    recordCbtAttemptResult,
    navigateToTab,
  } = useStudentPortal();

  const challenge = activeCbtArenaChallengeId
    ? cbtChallenges.find((c) => c.id === activeCbtArenaChallengeId) ?? null
    : null;

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [source, setSource] = useState<"hqb" | "local-hqb" | "fallback">("hqb");
  const [sessionToken, setSessionToken] = useState<string>("");
  const [durationSeconds, setDurationSeconds] = useState<number>(45);
  const [questions, setQuestions] = useState<SanitizedQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<CbtAttemptResult | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const answersRef = useRef<AnswerSelection[]>([]);
  const submittedRef = useRef(false);
  const sessionTokenRef = useRef("");

  const submitAnswers = useCallback(
    async (collected: AnswerSelection[]) => {
      if (submittedRef.current || !sessionTokenRef.current || !challenge) return;
      submittedRef.current = true;
      setSubmitting(true);
      setError(null);

      try {
        const res = await fetch("/api/student-portal/cbt/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionToken: sessionTokenRef.current,
            answers: collected,
          }),
          signal: AbortSignal.timeout(10_000),
        });

        if (!res.ok) {
          throw new Error("Could not submit CBT round to server.");
        }

        const graded = (await res.json()) as CbtAttemptResult;
        setResult(graded);
        recordCbtAttemptResult(challenge.id, graded);
      } catch (err) {
        submittedRef.current = false;
        setError(
          err instanceof Error
            ? err.message
            : "Submission failed. Please retry."
        );
      } finally {
        setSubmitting(false);
      }
    },
    [challenge, recordCbtAttemptResult]
  );

  useEffect(() => {
    if (!challenge) return;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10_000);

    async function startRound() {
      if (!challenge) return;
      setLoading(true);
      setSubmitting(false);
      setError(null);
      setResult(null);
      setQuestions([]);
      setIndex(0);
      setSessionToken("");
      sessionTokenRef.current = "";
      answersRef.current = [];
      submittedRef.current = false;

      try {
        const res = await fetch("/api/student-portal/cbt/start", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            challengeId: challenge.id,
            subject: challenge.subject,
          }),
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error("Could not start HQB CBT Arena round.");
        }
        const data = (await res.json()) as StartCbtResponse;
        if (!Array.isArray(data.questions) || data.questions.length === 0) {
          throw new Error("No HQB questions available for this challenge.");
        }
        setSource(data.source);
        setSessionToken(data.sessionToken);
        sessionTokenRef.current = data.sessionToken;
        setDurationSeconds(data.durationSeconds || 45);
        setQuestions(data.questions);
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error
            ? err.message
            : "Could not start HQB CBT Arena round."
        );
      } finally {
        clearTimeout(timeoutId);
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void startRound();

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [challenge, reloadNonce]);

  const handleTimerExpire = useCallback(() => {
    void submitAnswers(answersRef.current);
  }, [submitAnswers]);

  useEscapeKey(Boolean(challenge) && !submitting, () =>
    setActiveCbtArenaChallengeId(null)
  );

  if (!challenge) return null;

  const close = () => setActiveCbtArenaChallengeId(null);
  const currentQuestion = questions[index];

  const handleAnswer = (optIdx: number) => {
    if (!currentQuestion || submitting || submittedRef.current) return;
    const nextAnswers: AnswerSelection[] = [
      ...answersRef.current,
      { questionId: currentQuestion.id, selectedIndex: optIdx },
    ];
    answersRef.current = nextAnswers;

    if (index + 1 < questions.length) {
      setIndex((i) => i + 1);
    } else {
      void submitAnswers(nextAnswers);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cbt-arena-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) close();
      }}
      className="fixed inset-0 z-[70] flex items-end justify-center bg-[#171714]/60 p-2.5 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div className="portal-animate-sheet no-scrollbar max-h-[88dvh] w-full max-w-[480px] overflow-y-auto rounded-[28px] border-[1.5px] border-[#171714] bg-white p-4 shadow-2xl sm:p-5">
        {loading && (
          <div className="space-y-4 py-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-[1.5px] border-[#171714] bg-[#F5C518]">
              <Loader2 className="h-6 w-6 animate-spin text-[#171714]" aria-hidden="true" />
            </div>
            <div>
              <h3 id="cbt-arena-title" className="font-display text-lg font-bold text-[#171714]">
                Preparing 45s CBT Arena
              </h3>
              <p className="mt-0.5 text-xs text-black/55">
                Loading verified HQB {challenge.subject} challenge questions…
              </p>
            </div>
          </div>
        )}

        {!loading && error && !result && (
          <div className="space-y-4 py-6 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-[1.5px] border-[#171714] bg-[#F9A8D4]">
              <AlertCircle className="h-6 w-6 text-[#171714]" aria-hidden="true" />
            </div>
            <div>
              <h3 id="cbt-arena-title" className="font-display text-lg font-bold text-[#171714]">
                Arena Connection Error
              </h3>
              <p className="mt-1 text-xs text-black/60">{error}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={close}
                className="font-display flex-1 rounded-full border-[1.5px] border-[#171714] bg-white py-3 text-xs font-bold text-[#171714]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="font-display flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#171714] py-3 text-xs font-bold text-white"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#F5C518]" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          </div>
        )}

        {!loading && submitting && !result && (
          <div className="space-y-3 py-8 text-center">
            <Loader2
              className="mx-auto h-7 w-7 animate-spin text-[#171714]"
              aria-hidden="true"
            />
            <p id="cbt-arena-title" className="font-display text-base font-bold text-[#171714]">
              Grading your CBT Sprint…
            </p>
            <p className="text-xs text-black/55">
              Verifying answers & computing speed bonus on server
            </p>
          </div>
        )}

        {!loading && result && (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border-[1.5px] border-[#171714] bg-[#86EFAC]">
              <Trophy className="h-8 w-8 text-[#171714]" aria-hidden="true" />
            </div>
            <div>
              <span className="rounded-full bg-[#C4B5FD] px-3 py-0.5 text-[10px] font-bold text-[#171714]">
                CBT Score Submitted
              </span>
              <h3
                id="cbt-arena-title"
                className="font-display mt-1.5 text-xl font-bold text-[#171714]"
              >
                {challenge.shortName}
              </h3>
              <p className="text-xs text-black/55">
                {result.correctCount}/{result.totalQuestions} correct • {result.avgSpeed}/q • Your CBT score is now live on the leaderboard.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl border border-black/10 bg-[#FAFAF8] p-2.5">
                <p className="text-[10px] font-bold text-black/45">ACCURACY</p>
                <p className="font-display text-lg font-bold text-[#15803D]">
                  {result.accuracy}%
                </p>
              </div>
              <div className="rounded-2xl border border-[#171714]/15 bg-[#C4B5FD]/40 p-2.5">
                <p className="text-[10px] font-bold text-black/55">SPEED</p>
                <p className="font-display text-lg font-bold text-[#171714]">
                  +{result.speedBonus}
                </p>
              </div>
              <div className="rounded-2xl bg-[#171714] p-2.5 text-[#F5C518]">
                <p className="text-[10px] font-bold text-white/60">CBT PTS</p>
                <p className="font-display text-lg font-bold">{result.totalPts}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedBoardChallengeId(challenge.id);
                close();
                navigateToTab("ranks", "boards");
              }}
              className="font-display w-full rounded-full bg-[#171714] py-3.5 text-sm font-bold text-white transition active:scale-95"
            >
              View Live CBT Leaderboard
            </button>
          </div>
        )}

        {!loading && !submitting && !result && currentQuestion && sessionToken && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  id="cbt-arena-title"
                  className="rounded-full bg-[#F5C518] px-2.5 py-1 text-[10px] font-bold text-[#171714]"
                >
                  {challenge.shortName}
                </span>
                {(source === "hqb" || source === "local-hqb") && (
                  <span className="rounded-full border border-[#171714] bg-[#86EFAC]/55 px-2 py-0.5 text-[9px] font-extrabold text-[#171714]">
                    HQB
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={close}
                aria-label="Exit CBT Arena"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-black/5 text-[#171714] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <CbtArenaTimer
              key={sessionToken}
              durationSeconds={durationSeconds}
              active={!result && !submitting}
              onExpire={handleTimerExpire}
            />

            <div className="rounded-2xl border-[1.5px] border-[#171714] bg-[#FAFAF8] p-4">
              <p className="mb-1 text-[10px] font-bold uppercase text-black/45">
                Speed Q{index + 1} of {questions.length} • {currentQuestion.topic}
              </p>
              <p className="font-display text-sm font-bold leading-snug text-[#171714]">
                {currentQuestion.prompt}
              </p>
            </div>

            <div className="space-y-2">
              {currentQuestion.options.map((opt, idx) => (
                <button
                  key={`${currentQuestion.id}-cbt-${idx}`}
                  type="button"
                  onClick={() => handleAnswer(idx)}
                  className="flex w-full items-center gap-2.5 rounded-2xl border-[1.5px] border-[#171714]/25 bg-white p-3 text-left text-[#171714] transition hover:border-[#171714] hover:bg-[#F5C518]/20 active:scale-[0.98]"
                >
                  <span className="font-display flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/10 text-xs font-bold">
                    {LETTERS[idx] ?? idx + 1}
                  </span>
                  <span className="text-xs font-semibold">{opt}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
