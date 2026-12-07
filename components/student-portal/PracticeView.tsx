"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Circle,
  Clock,
  ListChecks,
  Play,
  Rocket,
  Star,
  Zap,
} from "lucide-react";
import type {
  ExamBoard,
  PracticeSubTab,
  PracticeSubject,
} from "@/types/student-portal";
import { PortalHeader } from "./PortalHeader";
import { PortalIcon } from "./PortalIcon";
import { useStudentPortal } from "./StudentPortalProvider";

const BOARDS: readonly ExamBoard[] = ["WAEC", "NECO", "JAMB"];
const SUBJECTS: readonly PracticeSubject[] = [
  "Mathematics",
  "Physics",
  "Chemistry",
  "Biology",
  "English",
];

function resolveSubTab(param: string | null): PracticeSubTab {
  return param === "track" ? "track" : "syllabus";
}

export function PracticeView() {
  const searchParams = useSearchParams();
  const initialTab = resolveSubTab(searchParams.get("tab"));

  const {
    examStrength,
    subjectStrength,
    weeklyStudyData,
    totalStudyMinutes,
    syllabusTopics,
    setActivePracticeLaunch,
  } = useStudentPortal();

  const [subTab, setSubTab] = useState<PracticeSubTab>(initialTab);
  const [selectedBoard, setSelectedBoard] = useState<ExamBoard>("WAEC");
  const [selectedSubject, setSelectedSubject] =
    useState<PracticeSubject>("Mathematics");
  const [selectedAnalyticsDay, setSelectedAnalyticsDay] = useState<string>(
    () => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date().getDay()] ?? "Mon",
  );

  // Keep query param navigation responsive when deep-linking while already on Practice
  const paramTab = searchParams.get("tab");
  const [lastParamTab, setLastParamTab] = useState<string | null>(paramTab);
  if (paramTab !== lastParamTab) {
    setLastParamTab(paramTab);
    if (paramTab) {
      setSubTab(resolveSubTab(paramTab));
    }
  }

  const stats = subjectStrength[selectedSubject];
  const mastery =
    stats.attempted > 0 ? Math.round((stats.correct / stats.attempted) * 100) : 0;
  const topics = syllabusTopics[selectedSubject] ?? [];

  const studyHrs = Math.floor(totalStudyMinutes / 60);
  const studyRemMins = totalStudyMinutes % 60;
  const weeklyStudyLabel =
    studyHrs > 0 ? `${studyHrs}h ${studyRemMins}m` : `${studyRemMins}m`;

  const overallReadiness = Math.round(
    (examStrength.WAEC.readiness +
      examStrength.NECO.readiness +
      examStrength.JAMB.readiness) /
      3
  );

  return (
    <div className="portal-animate-view space-y-4 lg:space-y-6">
      <PortalHeader
        title="Practice"
        subtitle="WAEC • NECO • JAMB • Powered by HQB"
        icon="book-open-check"
        iconBgClass="bg-[#F5C518]"
      />

      {/* 2-Tab Pill Switcher */}
      <div
        role="tablist"
        aria-label="Practice sections"
        className="grid max-w-md grid-cols-2 gap-1 rounded-full border border-black/10 bg-white p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "syllabus"}
          onClick={() => setSubTab("syllabus")}
          className={`font-display rounded-full py-2 text-xs font-semibold transition ${
            subTab === "syllabus"
              ? "bg-[#171714] text-white shadow-sm"
              : "text-black/55 hover:text-[#171714]"
          }`}
        >
          Practice Syllabus
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "track"}
          onClick={() => setSubTab("track")}
          className={`font-display rounded-full py-2 text-xs font-semibold transition ${
            subTab === "track"
              ? "bg-[#171714] text-white shadow-sm"
              : "text-black/55 hover:text-[#171714]"
          }`}
        >
          Track Record
        </button>
      </div>

      {/* PRACTICE SYLLABUS VIEW */}
      {subTab === "syllabus" && (
        <div className="space-y-3.5">
          <div className="grid max-w-md grid-cols-3 gap-2">
            {BOARDS.map((b) => {
              const active = selectedBoard === b;
              return (
                <button
                  key={b}
                  type="button"
                  onClick={() => setSelectedBoard(b)}
                  className={`font-display rounded-full border-[1.5px] py-2 text-xs font-bold transition ${
                    active
                      ? "border-[#171714] bg-[#171714] text-[#F5C518]"
                      : "border-black/15 bg-white text-[#171714] hover:border-[#171714]/50"
                  }`}
                >
                  {b}
                </button>
              );
            })}
          </div>

          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            {SUBJECTS.map((s) => {
              const active = selectedSubject === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSelectedSubject(s)}
                  className={`font-display shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "border-[1.5px] border-[#171714] bg-[#F5C518] text-[#171714]"
                      : "border border-black/10 bg-white text-black/60 hover:text-[#171714]"
                  }`}
                >
                  {s}
                </button>
              );
            })}
          </div>

          {/* Lesson Details Pastel Hero + Overlapping White Sheet */}
          <div className="overflow-hidden rounded-[26px] border-[1.5px] border-[#171714] bg-white shadow-sm lg:grid lg:grid-cols-12">
            <div className="bg-[#C4B5FD] px-5 pb-8 pt-5 text-center lg:col-span-5 lg:flex lg:flex-col lg:items-center lg:justify-center lg:pb-6">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-[1.5px] border-[#171714] bg-white text-[#171714] shadow-sm">
                <PortalIcon name={stats.icon} className="h-7 w-7" />
              </div>
              <span className="mt-3 inline-block rounded-full bg-[#171714] px-3 py-0.5 text-[10px] font-bold text-[#F5C518]">
                {selectedBoard} Syllabus • HQB Live
              </span>
              <h2 className="font-display mt-1.5 text-xl font-bold text-[#171714]">
                {selectedBoard} {selectedSubject} Objective
              </h2>
            </div>

            <div className="-mt-4 space-y-4 rounded-t-[24px] bg-white p-4 lg:col-span-7 lg:mt-0 lg:rounded-none lg:border-l-[1.5px] lg:border-[#171714] lg:p-6">
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-2xl bg-[#BAE6FD]/65 p-3">
                  <BookOpen
                    className="mb-1.5 h-4 w-4 text-[#0284C7]"
                    aria-hidden="true"
                  />
                  <p className="font-display text-lg font-bold leading-none text-[#171714]">
                    {stats.topics}
                  </p>
                  <p className="mt-1 text-[10px] font-semibold text-black/55">
                    Topics
                  </p>
                </div>

                <div className="rounded-2xl bg-[#FED7AA]/75 p-3">
                  <ListChecks
                    className="mb-1.5 h-4 w-4 text-[#EA580C]"
                    aria-hidden="true"
                  />
                  <p className="font-display text-lg font-bold leading-none text-[#171714]">
                    {stats.mcqs}
                  </p>
                  <p className="mt-1 text-[10px] font-semibold text-black/55">
                    MCQs
                  </p>
                </div>

                <div className="rounded-2xl bg-[#C4B5FD]/50 p-3">
                  <Star
                    className="mb-1.5 h-4 w-4 text-[#6D28D9]"
                    aria-hidden="true"
                  />
                  <p className="font-display text-lg font-bold leading-none text-[#171714]">
                    {mastery}%
                  </p>
                  <p className="mt-1 text-[10px] font-semibold text-black/55">
                    Mastery
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="font-display text-xs font-bold uppercase tracking-wider text-black/50">
                  Syllabus Topics
                </p>
                {topics.map((tp) => (
                  <button
                    key={tp.id}
                    type="button"
                    onClick={() =>
                      setActivePracticeLaunch({
                        board: selectedBoard,
                        subject: selectedSubject,
                        topicName: tp.name,
                      })
                    }
                    className="flex w-full items-center justify-between rounded-2xl border border-black/10 bg-[#FAFAF8] p-3 text-left transition hover:border-[#171714]/40 active:scale-[0.98]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-black/10 bg-white text-[#171714]">
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-display truncate text-xs font-bold text-[#171714]">
                          {tp.name}
                        </p>
                        <p className="text-[10px] text-black/50">{tp.duration}</p>
                      </div>
                    </div>
                    {tp.done ? (
                      <CheckCircle2
                        className="h-4 w-4 shrink-0 text-[#6D28D9]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="h-4 w-4 shrink-0 text-black/25"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  setActivePracticeLaunch({
                    board: selectedBoard,
                    subject: selectedSubject,
                  })
                }
                className="font-display flex w-full items-center justify-center gap-2 rounded-full bg-[#171714] py-3.5 text-sm font-bold text-white transition active:scale-95"
              >
                <Zap
                  className="h-4 w-4 fill-[#F5C518] text-[#F5C518]"
                  aria-hidden="true"
                />
                <span>Start Objective Practice</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TRACK RECORD VIEW */}
      {subTab === "track" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="font-display text-2xl font-bold leading-tight text-[#171714]">
              Learning
              <br className="lg:hidden" /> Overview
            </h2>
            <span className="flex items-center gap-1 rounded-full border border-black/10 bg-white px-3.5 py-1.5 text-xs font-bold text-[#171714] shadow-sm">
              <span>Weekly</span>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Left Column: Chart + KPI Cards */}
            <div className="space-y-4 lg:col-span-6">
              {/* Interactive Mon-Sun Pill Bar Chart */}
              <div className="rounded-[24px] border-[1.5px] border-[#171714] bg-white p-4 shadow-sm">
                <div className="flex h-44 items-end justify-between gap-2 pb-1 pt-8">
                  {weeklyStudyData.map((d) => {
                    const active = selectedAnalyticsDay === d.day;
                    return (
                      <button
                        key={d.day}
                        type="button"
                        onClick={() => setSelectedAnalyticsDay(d.day)}
                        aria-label={`${d.day}: ${d.hrs} hours studied`}
                        aria-pressed={active}
                        className="relative flex h-full flex-1 flex-col items-center justify-end focus-visible:outline-none"
                      >
                        {active && (
                          <span className="absolute -top-6 whitespace-nowrap rounded-full bg-[#171714] px-2.5 py-0.5 text-[10px] font-bold text-white shadow">
                            {d.hrs} hrs
                          </span>
                        )}
                        <div
                          className={`w-full max-w-[30px] rounded-full transition-all duration-300 ${
                            active ? "bg-[#A78BFA]" : "bg-[#C4B5FD]/35 hover:bg-[#C4B5FD]/65"
                          }`}
                          style={{ height: `${d.pct}%` }}
                        />
                    <span
                      className={`mt-2 text-[10px] font-bold ${
                        active ? "text-[#171714]" : "text-[#171714]/65"
                      }`}
                    >
                      {d.day}
                    </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[22px] border-[1.5px] border-[#171714] bg-[#C4B5FD] p-4 text-[#171714]">
                  <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-white/60">
                    <Clock className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <p className="text-[11px] font-semibold text-[#171714]/75">
                    Weekly study time
                  </p>
                  <p className="font-display mt-0.5 text-xl font-bold tabular-nums">
                    {weeklyStudyLabel}
                  </p>
                </div>

                <div className="rounded-[22px] border-[1.5px] border-[#171714] bg-[#BAE6FD] p-4 text-[#171714]">
                  <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-white/60">
                    <Rocket className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <p className="text-[11px] font-semibold text-[#171714]/75">
                    Exam Readiness
                  </p>
                  <p className="font-display mt-0.5 text-xl font-bold tabular-nums">
                    {overallReadiness}%
                  </p>
                </div>
              </div>
            </div>

            {/* Right Column: Exam Strength & Subject Strength Meters */}
            <div className="space-y-4 lg:col-span-6">
              <div className="space-y-3 rounded-[22px] border-[1.5px] border-[#171714] bg-white p-4">
                <h3 className="font-display text-sm font-bold text-[#171714]">
                  Exam Strength
                </h3>
                {(Object.entries(examStrength) as Array<[ExamBoard, typeof examStrength.WAEC]>).map(
                  ([name, data]) => (
                    <div key={name}>
                      <div className="mb-1 flex justify-between text-xs font-bold text-[#171714]">
                        <span>{name}</span>
                        <span>{data.readiness}%</span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/5">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${data.barClass}`}
                          style={{ width: `${data.readiness}%` }}
                        />
                      </div>
                    </div>
                  )
                )}
              </div>

              <div className="space-y-3 rounded-[22px] border-[1.5px] border-[#171714] bg-white p-4">
                <h3 className="font-display text-sm font-bold text-[#171714]">
                  Subject Strength
                </h3>
                {(
                  Object.entries(subjectStrength) as Array<
                    [PracticeSubject, typeof subjectStrength.Mathematics]
                  >
                ).map(([name, data]) => {
                  const pct = Math.round(
                    (data.correct / Math.max(1, data.attempted)) * 100
                  );
                  return (
                    <div key={name}>
                      <div className="mb-1 flex justify-between text-xs font-bold text-[#171714]">
                        <span>{name}</span>
                        <span>
                          {pct}% ({data.correct}/{data.attempted})
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/5">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: data.colorHex,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
