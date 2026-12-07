"use client";

import Link from "next/link";
import { CheckSquare, Play, Square, Target, X } from "lucide-react";
import { useStudentPortal } from "./StudentPortalProvider";
import { useEscapeKey } from "./useEscapeKey";

export function ExamChecklistModal() {
  const {
    academics,
    activeExamModalId,
    setActiveExamModalId,
    toggleExamChecklistItem,
    navigateToTab,
    setActivePracticeLaunch,
  } = useStudentPortal();

  useEscapeKey(Boolean(activeExamModalId), () => setActiveExamModalId(null));

  if (!activeExamModalId) return null;

  const exam =
    academics.incomingExams.find((ex) => ex.id === activeExamModalId) ??
    academics.incomingExams[0];

  if (!exam) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="exam-checklist-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) setActiveExamModalId(null);
      }}
      className="fixed inset-0 z-[70] flex items-end justify-center bg-[#171714]/55 p-2.5 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div className="portal-animate-sheet no-scrollbar max-h-[88dvh] w-full max-w-[440px] overflow-y-auto rounded-[28px] border-[1.5px] border-[#171714] bg-white p-4 shadow-2xl sm:p-5">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span
              className={`rounded-full border border-[#171714] px-3 py-1 text-[10px] font-bold text-[#171714] ${exam.pillBgClass}`}
            >
              {exam.board} • {exam.countdown}
            </span>
            <button
              type="button"
              onClick={() => setActiveExamModalId(null)}
              aria-label="Close exam prep checklist"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-black/5 text-[#171714] transition hover:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div>
            <h3
              id="exam-checklist-title"
              className="font-display text-xl font-bold text-[#171714]"
            >
              {exam.title}
            </h3>
            <p className="mt-1 text-xs text-black/55">
              {exam.date} • {exam.time} • {exam.venue}
            </p>
          </div>

          <div className="space-y-2.5 rounded-2xl border border-black/10 bg-[#FAFAF8] p-3.5">
            <div className="flex items-center justify-between">
              <span className="font-display text-xs font-bold uppercase text-black/50">
                Exam Prep Checklist
              </span>
              <span className="rounded-full bg-[#86EFAC]/45 px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                +15 XP / topic
              </span>
            </div>

            <div className="space-y-2">
              {exam.checklist.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleExamChecklistItem(exam.id, item.id)}
                  className={`flex w-full items-center gap-2.5 rounded-xl p-1.5 text-left text-xs font-semibold transition hover:bg-black/5 ${
                    item.done ? "text-black/40 line-through" : "text-[#171714]"
                  }`}
                >
                  {item.done ? (
                    <CheckSquare
                      className="h-4 w-4 shrink-0 text-[#15803D]"
                      aria-hidden="true"
                    />
                  ) : (
                    <Square
                      className="h-4 w-4 shrink-0 text-black/40"
                      aria-hidden="true"
                    />
                  )}
                  <span>{item.text}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            {exam.startHref && (
              <Link
                href={exam.startHref}
                onClick={() => setActiveExamModalId(null)}
                className="font-display flex w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-[#171714] bg-[#F5C518] py-3.5 text-sm font-bold text-[#171714] transition active:scale-95"
              >
                <Play className="h-4 w-4 fill-[#171714]" aria-hidden="true" />
                <span>Start Assigned Exam</span>
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                setActiveExamModalId(null);
                navigateToTab("practice", "syllabus");
                setActivePracticeLaunch({
                  board: exam.board,
                  subject: exam.subject,
                });
              }}
              className="font-display flex w-full items-center justify-center gap-2 rounded-full bg-[#171714] py-3.5 text-sm font-bold text-white transition active:scale-95"
            >
              <Target className="h-4 w-4 text-[#F5C518]" aria-hidden="true" />
              <span>Practice {exam.subject} MCQs</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
