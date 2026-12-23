"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  BookOpen,
  Check,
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
import {
  CANONICAL_HQB_SUBJECTS,
  getDefaultTopicsForSubject,
  getSubjectVisualMeta,
} from "@/lib/student-portal-constants";
import { fetchLiveHqbSubjects } from "@/lib/student-portal-data";
import type {
  ExamBoard,
  HqbSubjectOption,
  PracticeSubTab,
  TrackRecordPeriodKey,
} from "@/types/student-portal";
import { PortalHeader } from "./PortalHeader";
import { PortalIcon } from "./PortalIcon";
import { useStudentPortal } from "./StudentPortalProvider";

const BOARDS: readonly ExamBoard[] = ["WAEC", "NECO", "JAMB"];
const PRACTICE_COUNTS: readonly (10 | 20 | 30)[] = [10, 20, 30];

const PERIOD_OPTIONS: ReadonlyArray<{
  key: TrackRecordPeriodKey;
  label: string;
  kpiLabel: string;
}> = [
  { key: "weekly", label: "This Week", kpiLabel: "Weekly study time" },
  { key: "monthly", label: "Last 30 Days", kpiLabel: "30-day study time" },
  { key: "allTime", label: "All Time", kpiLabel: "All-time study time" },
];

function resolveSubTab(param: string | null): PracticeSubTab {
  return param === "track" ? "track" : "syllabus";
}

function formatDurationMinutes(mins: number): string {
  const safe = Math.max(0, Math.round(mins));
  const hrs = Math.floor(safe / 60);
  const rem = safe % 60;
  return hrs > 0 ? `${hrs}h ${rem}m` : `${rem}m`;
}

export function PracticeView() {
  const searchParams = useSearchParams();
  const initialTab = resolveSubTab(searchParams.get("tab"));

  const {
    examStrength,
    subjectStrength,
    trackRecordPeriods,
    syllabusTopics,
    setActivePracticeLaunch,
  } = useStudentPortal();

  const [subTab, setSubTab] = useState<PracticeSubTab>(initialTab);
  const [selectedBoard, setSelectedBoard] = useState<ExamBoard>("WAEC");
  const [subjectsByBoard, setSubjectsByBoard] = useState<
    Record<string, HqbSubjectOption[]>
  >({});
  const [selectedSubject, setSelectedSubject] = useState<string>("Mathematics");
  const [selectedCount, setSelectedCount] = useState<10 | 20 | 30>(10);

  // Interactive Track Record period dropdown
  const [selectedPeriod, setSelectedPeriod] = useState<TrackRecordPeriodKey>("weekly");
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);
  const periodMenuRef = useRef<HTMLDivElement | null>(null);
  const [selectedBarLabel, setSelectedBarLabel] = useState<string>("");

  // Keep query param navigation responsive when deep-linking while already on Practice
  const paramTab = searchParams.get("tab");
  const [lastParamTab, setLastParamTab] = useState<string | null>(paramTab);
  if (paramTab !== lastParamTab) {
    setLastParamTab(paramTab);
    if (paramTab) {
      setSubTab(resolveSubTab(paramTab));
    }
  }

  // Fetch live HQB subjects for the active board
  useEffect(() => {
    let cancelled = false;
    fetchLiveHqbSubjects(selectedBoard)
      .then((items) => {
        if (!cancelled && items.length > 0) {
          setSubjectsByBoard((prev) => ({ ...prev, [selectedBoard]: items }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedBoard]);

  // Close period dropdown on outside click or Escape
  useEffect(() => {
    if (!periodMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (periodMenuRef.current && !periodMenuRef.current.contains(e.target as Node)) {
        setPeriodMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPeriodMenuOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [periodMenuOpen]);

  const boardSubjects = useMemo<readonly HqbSubjectOption[]>(
    () => subjectsByBoard[selectedBoard] ?? CANONICAL_HQB_SUBJECTS,
    [selectedBoard, subjectsByBoard],
  );

  const activeSubject = useMemo(() => {
    if (boardSubjects.some((s) => s.label === selectedSubject)) return selectedSubject;
    return boardSubjects[0]?.label ?? "Mathematics";
  }, [boardSubjects, selectedSubject]);

  const subjectVisual = getSubjectVisualMeta(activeSubject);
  const stats = subjectStrength[activeSubject] ?? {
    attempted: 0,
    correct: 0,
    topics: getDefaultTopicsForSubject(activeSubject).length,
    mcqs: 0,
    ...subjectVisual,
  };
  const mastery =
    stats.attempted > 0 ? Math.round((stats.correct / stats.attempted) * 100) : 0;
  const topics =
    syllabusTopics[activeSubject] ?? getDefaultTopicsForSubject(activeSubject);

  // Active Track Record period data
  const activePeriodMeta =
    PERIOD_OPTIONS.find((p) => p.key === selectedPeriod) ?? PERIOD_OPTIONS[0];
  const periodSummary = trackRecordPeriods[selectedPeriod];
  const activeBars = periodSummary.bars;

  const activeBarDay = useMemo(() => {
    if (selectedBarLabel && activeBars.some((b) => b.day === selectedBarLabel)) {
      return selectedBarLabel;
    }
    return activeBars[activeBars.length - 1]?.day ?? "Mon";
  }, [activeBars, selectedBarLabel]);

  const activeExamStrength = periodSummary.examStrength ?? examStrength;
  const overallReadiness = Math.round(
    (activeExamStrength.WAEC.readiness +
      activeExamStrength.NECO.readiness +
      activeExamStrength.JAMB.readiness) /
      3,
  );

  const periodSubjectRows = useMemo(() => {
    if (periodSummary.subjectStrength.length > 0) {
      return periodSummary.subjectStrength;
    }
    return Object.entries(subjectStrength).map(([subject, data]) => ({
      subject,
      attempted: data.attempted,
      correct: data.correct,
      studyMinutes: 0,
      accuracy: data.attempted > 0 ? Math.round((data.correct / data.attempted) * 100) : 0,
      colorHex: data.colorHex,
    }));
  }, [periodSummary.subjectStrength, subjectStrength]);

  return (
    <div className="portal-animate-view space-y-4 lg:space-y-6">
      <PortalHeader
        title="Practice"
        subtitle="WAEC • NECO • JAMB • Live from HQB"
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
              : "text-[#171714]/70 hover:text-[#171714]"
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
              : "text-[#171714]/70 hover:text-[#171714]"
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
                  className={`font-display min-h-10 rounded-full border-[1.5px] py-2 text-xs font-bold transition ${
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

          {/* Live HQB Subjects Picker */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#171714]/65">
                {selectedBoard} HQB Subjects ({boardSubjects.length})
              </span>
            </div>
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
              {boardSubjects.map((s) => {
                const active = activeSubject === s.label;
                return (
                  <button
                    key={s.slug}
                    type="button"
                    onClick={() => setSelectedSubject(s.label)}
                    className={`font-display min-h-9 shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "border-[1.5px] border-[#171714] bg-[#F5C518] text-[#171714]"
                        : "border border-black/15 bg-white text-[#171714]/75 hover:border-[#171714]/45 hover:text-[#171714]"
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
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
                {selectedBoard} {activeSubject} Objective
              </h2>
            </div>

            <div className="-mt-4 space-y-4 rounded-t-[24px] bg-white p-4 lg:col-span-7 lg:mt-0 lg:rounded-none lg:border-l-[1.5px] lg:border-[#171714] lg:p-6">
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-2xl bg-[#BAE6FD]/65 p-3">
                  <BookOpen
                    className="mb-1.5 h-4 w-4 text-[#0284C7]"
                    aria-hidden="true"
                  />
                  <p className="font-display text-lg font-bold leading-none tabular-nums text-[#171714]">
                    {topics.length}
                  </p>
                  <p className="mt-1 text-[10px] font-semibold text-[#171714]/70">
                    Topics
                  </p>
                </div>

                <div className="rounded-2xl bg-[#FED7AA]/75 p-3">
                  <ListChecks
                    className="mb-1.5 h-4 w-4 text-[#EA580C]"
                    aria-hidden="true"
                  />
                  <p className="font-display text-lg font-bold leading-none tabular-nums text-[#171714]">
                    {stats.mcqs}
                  </p>
                  <p className="mt-1 text-[10px] font-semibold text-[#171714]/70">
                    Practiced
                  </p>
                </div>

                <div className="rounded-2xl bg-[#C4B5FD]/50 p-3">
                  <Star
                    className="mb-1.5 h-4 w-4 text-[#6D28D9]"
                    aria-hidden="true"
                  />
                  <p className="font-display text-lg font-bold leading-none tabular-nums text-[#171714]">
                    {mastery}%
                  </p>
                  <p className="mt-1 text-[10px] font-semibold text-[#171714]/70">
                    Mastery
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="font-display text-xs font-bold uppercase tracking-wider text-[#171714]/65">
                  Syllabus Topics
                </p>
                {topics.map((tp) => (
                  <button
                    key={tp.id}
                    type="button"
                    onClick={() =>
                      setActivePracticeLaunch({
                        board: selectedBoard,
                        subject: activeSubject,
                        topicName: tp.name,
                        count: selectedCount,
                      })
                    }
                    className="flex min-h-12 w-full items-center justify-between rounded-2xl border border-black/10 bg-[#FAFAF8] p-3 text-left transition hover:border-[#171714]/40 active:scale-[0.98]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-black/10 bg-white text-[#171714]">
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-display truncate text-xs font-bold text-[#171714]">
                          {tp.name}
                        </p>
                        <p className="text-[10px] text-[#171714]/65">{tp.duration}</p>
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

              <div className="rounded-2xl border border-black/10 bg-[#FAFAF8] p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-display text-xs font-bold uppercase tracking-wider text-[#171714]/70">
                    Session length
                  </span>
                  <span className="text-[11px] font-semibold text-[#171714]/60">
                    Real HQB bank
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2" role="group" aria-label="Practice question count">
                  {PRACTICE_COUNTS.map((cnt) => {
                    const active = selectedCount === cnt;
                    return (
                      <button
                        key={cnt}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedCount(cnt)}
                        className={`font-display min-h-11 rounded-xl border-[1.5px] text-xs font-bold transition active:scale-95 ${
                          active
                            ? "border-[#171714] bg-[#F5C518] text-[#171714]"
                            : "border-black/15 bg-white text-[#171714]/80 hover:border-[#171714]/50"
                        }`}
                      >
                        {cnt} Questions
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  setActivePracticeLaunch({
                    board: selectedBoard,
                    subject: activeSubject,
                    count: selectedCount,
                  })
                }
                className="font-display flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#171714] py-3.5 text-sm font-bold text-white transition active:scale-95"
              >
                <Zap
                  className="h-4 w-4 fill-[#F5C518] text-[#F5C518]"
                  aria-hidden="true"
                />
                <span>Start {selectedCount}-Question {selectedBoard} {activeSubject} Practice</span>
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

            {/* Functional Period Dropdown */}
            <div ref={periodMenuRef} className="relative">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={periodMenuOpen}
                onClick={() => setPeriodMenuOpen((o) => !o)}
                className="font-display flex min-h-10 items-center gap-1.5 rounded-full border-[1.5px] border-[#171714] bg-white px-4 py-1.5 text-xs font-bold text-[#171714] shadow-xs transition hover:bg-[#FAFAF8] active:scale-95"
              >
                <span>{activePeriodMeta.label}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    periodMenuOpen ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>

              {periodMenuOpen && (
                <div
                  role="listbox"
                  aria-label="Track record time period"
                  className="absolute right-0 top-12 z-30 w-44 overflow-hidden rounded-2xl border-[1.5px] border-[#171714] bg-white p-1 shadow-xl"
                >
                  {PERIOD_OPTIONS.map((opt) => {
                    const active = opt.key === selectedPeriod;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          setSelectedPeriod(opt.key);
                          setSelectedBarLabel("");
                          setPeriodMenuOpen(false);
                        }}
                        className={`font-display flex min-h-10 w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold transition ${
                          active
                            ? "bg-[#171714] text-[#F5C518]"
                            : "text-[#171714] hover:bg-[#FAFAF8]"
                        }`}
                      >
                        <span>{opt.label}</span>
                        {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Left Column: Interactive Pill Bar Chart + KPI Cards */}
            <div className="space-y-4 lg:col-span-6">
              <div className="rounded-[24px] border-[1.5px] border-[#171714] bg-white p-4 shadow-sm">
                <div className="flex h-44 items-end justify-between gap-2 pb-1 pt-8">
                  {activeBars.map((d) => {
                    const active = activeBarDay === d.day;
                    return (
                      <button
                        key={d.day}
                        type="button"
                        onClick={() => setSelectedBarLabel(d.day)}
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
                          className={`w-full max-w-[34px] rounded-full transition-all duration-300 ${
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
                    {activePeriodMeta.kpiLabel}
                  </p>
                  <p className="font-display mt-0.5 text-xl font-bold tabular-nums">
                    {formatDurationMinutes(periodSummary.totalMinutes)}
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
                  Exam Strength ({activePeriodMeta.label})
                </h3>
                {(
                  Object.entries(activeExamStrength) as Array<
                    [ExamBoard, typeof activeExamStrength.WAEC]
                  >
                ).map(([name, data]) => (
                  <div key={name}>
                    <div className="mb-1 flex justify-between text-xs font-bold tabular-nums text-[#171714]">
                      <span>{name}</span>
                      <span>
                        {data.readiness}% ({data.correct}/{data.attempted})
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/5">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${data.barClass}`}
                        style={{ width: `${data.readiness}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3 rounded-[22px] border-[1.5px] border-[#171714] bg-white p-4">
                <h3 className="font-display text-sm font-bold text-[#171714]">
                  Subject Strength ({activePeriodMeta.label})
                </h3>
                {periodSubjectRows.length > 0 ? (
                  periodSubjectRows.map((row) => (
                    <div key={row.subject}>
                      <div className="mb-1 flex justify-between text-xs font-bold tabular-nums text-[#171714]">
                        <span>{row.subject}</span>
                        <span>
                          {row.accuracy}% ({row.correct}/{row.attempted})
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/5">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${row.accuracy}%`,
                            backgroundColor: row.colorHex,
                          }}
                        />
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[#171714]/70">
                    Complete a practice drill to start tracking subject mastery for this period.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
