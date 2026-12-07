"use client";

import { Calendar, CalendarClock, Cpu, Trophy, X, Zap } from "lucide-react";
import { useStudentPortal } from "./StudentPortalProvider";
import { useEscapeKey } from "./useEscapeKey";

export function ChallengeDetailSheet() {
  const {
    cbtChallenges,
    activeChallengeSheetId,
    setActiveChallengeSheetId,
    setActiveCbtArenaChallengeId,
    setSelectedBoardChallengeId,
    enterChallenge,
    navigateToTab,
  } = useStudentPortal();

  useEscapeKey(Boolean(activeChallengeSheetId), () =>
    setActiveChallengeSheetId(null)
  );

  if (!activeChallengeSheetId) return null;

  const challenge = cbtChallenges.find((c) => c.id === activeChallengeSheetId);
  if (!challenge) return null;

  const close = () => setActiveChallengeSheetId(null);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="challenge-sheet-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      className="fixed inset-0 z-[70] flex items-end justify-center bg-[#171714]/55 p-2.5 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div className="portal-animate-sheet no-scrollbar max-h-[88dvh] w-full max-w-[440px] overflow-y-auto rounded-[28px] border-[1.5px] border-[#171714] bg-white p-4 shadow-2xl sm:p-5">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="rounded-full border border-[#171714] bg-[#F5C518] px-3 py-0.5 text-[11px] font-bold text-[#171714]">
              {challenge.scopeLabel} Challenge
            </span>
            <button
              type="button"
              onClick={close}
              aria-label="Close challenge details"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-black/5 text-[#171714] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <h3
            id="challenge-sheet-title"
            className="font-display text-xl font-bold leading-snug text-[#171714]"
          >
            {challenge.title}
          </h3>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-black/15 bg-[#FAFAF8] p-3">
              <p className="text-[10px] font-semibold text-black/45">Start Date</p>
              <p className="font-display mt-1 flex items-center gap-1.5 text-xs font-bold text-[#171714]">
                <Calendar className="h-3.5 w-3.5 text-[#F43F5E]" aria-hidden="true" />
                <span>{challenge.startDate}</span>
              </p>
            </div>
            <div className="rounded-2xl border border-black/15 bg-[#FAFAF8] p-3">
              <p className="text-[10px] font-semibold text-black/45">Due Date</p>
              <p className="font-display mt-1 flex items-center gap-1.5 text-xs font-bold text-[#171714]">
                <CalendarClock className="h-3.5 w-3.5 text-[#F43F5E]" aria-hidden="true" />
                <span>{challenge.dueDate}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl bg-[#BAE6FD]/45 p-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-black/10 bg-white text-[#0284C7]">
              <Cpu className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-xs font-bold text-[#171714]">
                45s Interactive CBT Arena • HQB Live
              </p>
              <p className="text-[10px] text-black/55">
                CBT data is separate from official school report sheets
              </p>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={() => {
                enterChallenge(challenge.id);
                setActiveChallengeSheetId(null);
                setActiveCbtArenaChallengeId(challenge.id);
              }}
              className="font-display flex w-full items-center justify-center gap-2 rounded-full bg-[#171714] py-3.5 text-sm font-bold text-white transition active:scale-95"
            >
              <Zap
                className="h-4 w-4 fill-[#F5C518] text-[#F5C518]"
                aria-hidden="true"
              />
              <span>
                {challenge.entered ? "Start CBT Round" : "Apply & Start CBT Round"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedBoardChallengeId(challenge.id);
                setActiveChallengeSheetId(null);
                navigateToTab("ranks", "boards");
              }}
              className="font-display flex w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-[#171714] bg-white py-3 text-sm font-bold text-[#171714] transition active:scale-95"
            >
              <Trophy className="h-4 w-4" aria-hidden="true" />
              <span>View Challenge Board</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
