"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Flame,
  Lightbulb,
  Loader2,
  RotateCcw,
  Trophy,
  X,
} from "lucide-react";
import type {
  PracticeVerifyResponse,
  SanitizedQuestion,
} from "@/types/student-portal";
import { useStudentPortal } from "./StudentPortalProvider";
import { useEscapeKey } from "./useEscapeKey";

interface PracticeApiResponse {
  source: "hqb" | "local-hqb" | "fallback";
  sessionToken: string;
  questions: SanitizedQuestion[];
}

const OPTION_LETTERS = ["A", "B", "C", "D", "E"] as const;

export function PracticeQuizModal() {
  const {
    activePracticeLaunch,
    setActivePracticeLaunch,
    recordPracticeAnswer,
    recordPracticeSessionComplete,
    triggerConfetti,
    pushLiveNotification,
    navigateToTab,
  } = useStudentPortal();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [source, setSource] = useState<"hqb" | "local-hqb" | "fallback">("hqb");
  const [sessionToken, setSessionToken] = useState<string>("");
  const [questions, setQuestions] = useState<SanitizedQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState<PracticeVerifyResponse | null>(null);
  const [finished, setFinished] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [startedAtMs, setStartedAtMs] = useState<number>(() => Date.now());
  const [diagramFailedIds, setDiagramFailedIds] = useState<Set<string>>(() => new Set());

  useEscapeKey(Boolean(activePracticeLaunch), () => setActivePracticeLaunch(null));

  useEffect(() => {
    if (!activePracticeLaunch) return;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10_000);

    async function loadQuestions() {
      if (!activePracticeLaunch) return;
      setLoading(true);
      setError(null);
      setQuestions([]);
      setSessionToken("");
      setIndex(0);
      setScore(0);
      setCombo(0);
      setXpEarned(0);
      setSelectedIndex(null);
      setVerified(null);
      setFinished(false);
      setDiagramFailedIds(new Set());

      try {
        const res = await fetch("/api/student-portal/hqb/practice", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            board: activePracticeLaunch.board,
            subject: activePracticeLaunch.subject,
            count: activePracticeLaunch.count ?? 10,
            ...(activePracticeLaunch.year ? { year: activePracticeLaunch.year } : {}),
          }),
          signal: controller.signal,
        });
        if (!res.ok) {
          const payload = (await res.json().catch(() => null)) as {
            error?: string;
            code?: string;
            availableYears?: number[];
          } | null;
          if (res.status === 404 && payload?.code === "YEAR_NOT_AVAILABLE") {
            const years = Array.isArray(payload.availableYears) && payload.availableYears.length > 0
              ? ` Available years: ${payload.availableYears.slice(0, 8).join(", ")}.`
              : "";
            throw new Error((payload.error || "Selected year is not available.") + years);
          }
          throw new Error(payload?.error || "Could not load HQB practice questions.");
        }
        const data = (await res.json()) as PracticeApiResponse;
        if (!Array.isArray(data.questions) || data.questions.length === 0) {
          throw new Error("No HQB questions available for this subject.");
        }
        setSource(data.source);
        setSessionToken(data.sessionToken);
        setQuestions(data.questions);
        setStartedAtMs(Date.now());
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error
            ? err.message
            : "Could not load HQB practice questions."
        );
      } finally {
        clearTimeout(timeoutId);
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadQuestions();

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [activePracticeLaunch, reloadNonce]);

  if (!activePracticeLaunch) return null;

  const close = () => setActivePracticeLaunch(null);

  const currentQuestion = questions[index];

  const handleSelectOption = async (optIdx: number) => {
    if (!currentQuestion || verified || verifying || !sessionToken) return;
    setSelectedIndex(optIdx);
    setVerifying(true);

    try {
      const res = await fetch("/api/student-portal/hqb/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionToken,
          questionId: currentQuestion.id,
          selectedIndex: optIdx,
        }),
        signal: AbortSignal.timeout(8000),
      });

      if (!res.ok) {
        throw new Error("Answer check failed.");
      }

      const result = (await res.json()) as PracticeVerifyResponse;
      setVerified(result);

      if (result.correct) {
        const nextCombo = combo + 1;
        const pts = 25 + (nextCombo >= 2 ? 5 : 0);
        setScore((s) => s + 1);
        setCombo(nextCombo);
        setXpEarned((x) => x + pts);
        recordPracticeAnswer({
          board: activePracticeLaunch.board,
          subject: activePracticeLaunch.subject,
          correct: true,
          xpDelta: pts,
        });
      } else {
        setCombo(0);
        recordPracticeAnswer({
          board: activePracticeLaunch.board,
          subject: activePracticeLaunch.subject,
          correct: false,
          xpDelta: 0,
        });
      }
    } catch {
      setSelectedIndex(null);
      setError("Could not verify your answer. Please tap again.");
    } finally {
      setVerifying(false);
    }
  };

  const handleNext = () => {
    if (index + 1 < questions.length) {
      setIndex((i) => i + 1);
      setSelectedIndex(null);
      setVerified(null);
      setError(null);
    } else {
      setFinished(true);
      triggerConfetti(52);
      const elapsedMins = Math.max(1, Math.round((Date.now() - startedAtMs) / 60_000));
      recordPracticeSessionComplete({
        board: activePracticeLaunch.board,
        subject: activePracticeLaunch.subject,
        attempted: questions.length,
        correct: score,
        studyMinutes: elapsedMins,
      });
      const acc = Math.round((score / Math.max(1, questions.length)) * 100);
      pushLiveNotification({
        category: "Exams",
        icon: "check-circle-2",
        title: `${activePracticeLaunch.board} ${activePracticeLaunch.subject} Practice Done!`,
        body: `You scored ${score}/${questions.length} (${acc}%) and earned +${xpEarned} XP.`,
        meta: "Saved to your live Hanoled Track Record.",
        ctaLabel: "Track Record",
        action: { type: "tab", tab: "practice", subTab: "track" },
      });
    }
  };

  const pct =
    questions.length > 0
      ? ((index + (verified ? 1 : 0)) / questions.length) * 100
      : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="practice-quiz-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      className="fixed inset-0 z-[70] flex items-end justify-center bg-[#171714]/55 p-2.5 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div className="portal-animate-sheet no-scrollbar max-h-[88dvh] w-full max-w-[480px] overflow-y-auto rounded-[28px] border-[1.5px] border-[#171714] bg-white p-4 shadow-2xl sm:p-5">
        {loading && (
          <div className="space-y-4 py-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-[1.5px] border-[#171714] bg-[#C4B5FD]">
              <Loader2 className="h-6 w-6 animate-spin text-[#171714]" aria-hidden="true" />
            </div>
            <div>
              <h3 id="practice-quiz-title" className="font-display text-lg font-bold text-[#171714]">
                Loading HQB Question Set
              </h3>
              <p className="mt-0.5 text-xs text-black/55">
                Pulling verified {activePracticeLaunch.board} {activePracticeLaunch.subject} past questions…
              </p>
            </div>
          </div>
        )}

        {!loading && error && questions.length === 0 && (
          <div className="space-y-4 py-6 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-[1.5px] border-[#171714] bg-[#F9A8D4]">
              <AlertCircle className="h-6 w-6 text-[#171714]" aria-hidden="true" />
            </div>
            <div>
              <h3 id="practice-quiz-title" className="font-display text-lg font-bold text-[#171714]">
                Couldn&apos;t load HQB questions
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

        {!loading && finished && (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border-[1.5px] border-[#171714] bg-[#F5C518]">
              <Trophy className="h-8 w-8 text-[#171714]" aria-hidden="true" />
            </div>
            <div>
              <h3
                id="practice-quiz-title"
                className="font-display text-xl font-bold text-[#171714]"
              >
                Practice Complete!
              </h3>
              <p className="mt-0.5 text-xs text-black/55">
                {activePracticeLaunch.board} • {activePracticeLaunch.subject}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl border border-black/10 bg-[#FAFAF8] p-3">
                <p className="text-[10px] font-bold text-black/45">SCORE</p>
                <p className="font-display text-lg font-bold text-[#171714]">
                  {score}/{questions.length}
                </p>
              </div>
              <div className="rounded-2xl border border-[#171714]/15 bg-[#86EFAC]/35 p-3">
                <p className="text-[10px] font-bold text-black/55">ACCURACY</p>
                <p className="font-display text-lg font-bold text-[#15803D]">
                  {Math.round((score / Math.max(1, questions.length)) * 100)}%
                </p>
              </div>
              <div className="rounded-2xl bg-[#171714] p-3 text-[#F5C518]">
                <p className="text-[10px] font-bold text-white/60">XP</p>
                <p className="font-display text-lg font-bold">+{xpEarned}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                close();
                navigateToTab("practice", "track");
              }}
              className="font-display w-full rounded-full bg-[#171714] py-3.5 text-sm font-bold text-white transition active:scale-95"
            >
              View Updated Track Record
            </button>
          </div>
        )}

        {!loading && !finished && currentQuestion && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  id="practice-quiz-title"
                  className="rounded-full bg-[#C4B5FD] px-2.5 py-1 text-[10px] font-bold text-[#171714]"
                >
                  {activePracticeLaunch.board} • {currentQuestion.subject}
                </span>
                {(source === "hqb" || source === "local-hqb") && (
                  <span className="rounded-full border border-[#171714] bg-[#86EFAC]/55 px-2 py-0.5 text-[9px] font-extrabold text-[#171714]">
                    HQB
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {combo >= 2 && (
                  <span className="flex items-center gap-1 rounded-full bg-[#F5C518] px-2 py-0.5 text-[10px] font-bold text-[#171714]">
                    <Flame className="h-3 w-3" aria-hidden="true" />
                    x{combo}
                  </span>
                )}
                <button
                  type="button"
                  onClick={close}
                  aria-label="Close practice quiz"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-black/5 text-[#171714] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-black/10">
              <div
                className="h-full rounded-full bg-[#171714] transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>

            <div className="rounded-2xl border-[1.5px] border-[#171714] bg-[#FAFAF8] p-4">
              <p className="mb-1 text-[10px] font-bold uppercase text-black/45">
                Question {index + 1} of {questions.length} • {currentQuestion.topic}
              </p>
              <p className="font-display text-sm font-bold leading-snug text-[#171714]">
                {currentQuestion.prompt}
              </p>
              {currentQuestion.diagramUrl && !diagramFailedIds.has(currentQuestion.id) && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={currentQuestion.diagramUrl}
                  alt={`Diagram for question ${index + 1}`}
                  loading="eager"
                  onError={() => {
                    setDiagramFailedIds((prev) => {
                      const next = new Set(prev);
                      next.add(currentQuestion.id);
                      return next;
                    });
                  }}
                  className="mt-3 max-h-56 w-full rounded-xl border border-black/10 bg-white object-contain p-1.5"
                />
              )}
              {currentQuestion.diagramUrl && diagramFailedIds.has(currentQuestion.id) && (
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#171714]/20 bg-[#FEF3C7] px-3 py-2 text-xs font-semibold text-[#171714]">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Diagram could not load right now. You can continue or retry this session.</span>
                </div>
              )}
            </div>

            {error && (
              <p className="rounded-xl bg-[#F9A8D4]/40 px-3 py-2 text-xs font-semibold text-[#171714]">
                {error}
              </p>
            )}

            <div className="space-y-2">
              {currentQuestion.options.map((opt, idx) => {
                let style =
                  "bg-white text-[#171714] border-[#171714]/25 hover:border-[#171714]";
                if (verified) {
                  if (idx === verified.correctIndex) {
                    style = "bg-[#86EFAC] text-[#171714] border-[#171714]";
                  } else if (idx === selectedIndex) {
                    style = "bg-[#F43F5E] text-white border-[#E11D48]";
                  } else {
                    style = "bg-white/60 text-black/40 border-black/10";
                  }
                } else if (verifying && idx === selectedIndex) {
                  style = "bg-[#F5C518]/45 text-[#171714] border-[#171714]";
                }

                return (
                  <button
                    key={`${currentQuestion.id}-opt-${idx}`}
                    type="button"
                    disabled={Boolean(verified) || verifying}
                    onClick={() => void handleSelectOption(idx)}
                    className={`flex w-full items-center gap-2.5 rounded-2xl border-[1.5px] p-3 text-left transition ${style}`}
                  >
                    <span className="font-display flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/10 text-xs font-bold">
                      {OPTION_LETTERS[idx] ?? idx + 1}
                    </span>
                    <span className="text-xs font-semibold">{opt}</span>
                  </button>
                );
              })}
            </div>

            {verified && (
              <>
                <div className="rounded-2xl border border-[#171714]/15 bg-[#FED7AA]/50 p-3 text-xs text-[#171714]">
                  <p className="font-display mb-0.5 flex items-center gap-1 font-bold">
                    <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Explanation</span>
                  </p>
                  <p className="leading-relaxed">{verified.explanation}</p>
                </div>
                <button
                  type="button"
                  onClick={handleNext}
                  className="font-display w-full rounded-full bg-[#171714] py-3 text-sm font-bold text-white transition active:scale-95"
                >
                  {index + 1 < questions.length
                    ? "Next Question"
                    : "Finish Practice"}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
