"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Award,
  Clock,
  Minus,
  Share2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import type {
  AcademicsSubTab,
  ScoreFilter,
  TermLabel,
  WeekdayShort,
} from "@/types/student-portal";
import { PortalHeader } from "./PortalHeader";
import { PortalIcon } from "./PortalIcon";
import { useStudentPortal } from "./StudentPortalProvider";

const SUB_TABS: ReadonlyArray<{ id: AcademicsSubTab; label: string }> = [
  { id: "timetable", label: "Timetable" },
  { id: "scores", label: "Scores" },
  { id: "report", label: "Report Card" },
];

const WEEKDAYS: ReadonlyArray<{ key: WeekdayShort; num: string }> = [
  { key: "Mon", num: "7" },
  { key: "Tue", num: "8" },
  { key: "Wed", num: "9" },
  { key: "Thu", num: "10" },
  { key: "Fri", num: "11" },
];

const SCORE_FILTERS: readonly ScoreFilter[] = ["All", "CA 1", "CA 2", "Quiz", "Exam"];
const TERMS: readonly TermLabel[] = ["1st Term", "2nd Term", "3rd Term"];

function resolveSubTab(param: string | null): AcademicsSubTab {
  if (param === "scores" || param === "report" || param === "timetable") {
    return param;
  }
  return "timetable";
}

export function AcademicsView() {
  const searchParams = useSearchParams();
  const initialTab = resolveSubTab(searchParams.get("tab"));

  const { student, academics, triggerConfetti, pushLiveNotification } =
    useStudentPortal();

  const [subTab, setSubTab] = useState<AcademicsSubTab>(initialTab);
  const [selectedDay, setSelectedDay] = useState<WeekdayShort>("Mon");
  const [scoreFilter, setScoreFilter] = useState<ScoreFilter>("All");
  const [selectedTerm, setSelectedTerm] = useState<TermLabel>("2nd Term");

  // Keep query param navigation responsive when deep-linking while already on Academics
  const paramTab = searchParams.get("tab");
  const [lastParamTab, setLastParamTab] = useState<string | null>(paramTab);
  if (paramTab !== lastParamTab) {
    setLastParamTab(paramTab);
    if (paramTab) {
      setSubTab(resolveSubTab(paramTab));
    }
  }

  const dayEvents = academics.timetable[selectedDay] ?? [];

  const filteredScores = useMemo(
    () =>
      scoreFilter === "All"
        ? academics.schoolScores
        : academics.schoolScores.filter((s) => s.category === scoreFilter),
    [academics.schoolScores, scoreFilter]
  );

  const reportCard = academics.reportCards[selectedTerm];

  const handleShareReportCard = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard
        .writeText(
          `${student.school} • ${selectedTerm} Official Report Sheet (${student.name}) — Average: ${reportCard.average}, Position: ${reportCard.position}`
        )
        .catch(() => {});
    }
    triggerConfetti(55);
    pushLiveNotification({
      category: "Results",
      icon: "share-2",
      title: `${selectedTerm} Report Card Shared`,
      body: `Your official ${student.school} report sheet link was copied to share.`,
      meta: `Average: ${reportCard.average} • Position: ${reportCard.position}`,
      ctaLabel: "View Report",
      action: { type: "tab", tab: "academics", subTab: "report" },
    });
  };

  return (
    <div className="portal-animate-view space-y-4 lg:space-y-6">
      <PortalHeader
        title="Academics"
        subtitle={`${student.school} • ${student.classShort}`}
        icon="calendar-days"
        iconBgClass="bg-[#C4B5FD]"
      />

      {/* 3-Tab Pill Switcher */}
      <div
        role="tablist"
        aria-label="Academics sections"
        className="grid max-w-md grid-cols-3 gap-1 rounded-full border border-black/10 bg-white p-1"
      >
        {SUB_TABS.map((t) => {
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(t.id)}
              className={`font-display rounded-full py-2 text-xs font-semibold transition-all ${
                active ? "bg-[#171714] text-white shadow-sm" : "text-black/55 hover:text-[#171714]"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TIMETABLE VIEW */}
      {subTab === "timetable" && (
        <div className="space-y-4">
          <div className="grid max-w-md grid-cols-5 gap-2">
            {WEEKDAYS.map((d) => {
              const active = selectedDay === d.key;
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => setSelectedDay(d.key)}
                  className={`flex flex-col items-center rounded-full py-2.5 transition ${
                    active
                      ? "bg-[#171714] text-white shadow-md"
                      : "border border-black/10 bg-white text-[#171714] hover:border-black/30"
                  }`}
                >
                  <span className="font-display text-sm font-bold tabular-nums">{d.num}</span>
                  <span
                    className={`text-[10px] font-semibold ${
                      active ? "text-white/80" : "text-[#171714]/70"
                    }`}
                  >
                    {d.key}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="space-y-3 pt-1 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
            {dayEvents.map((ev) => (
              <div key={ev.id} className="flex items-start gap-3">
                <span className="w-11 shrink-0 pt-3 text-[11px] font-semibold tabular-nums text-[#171714]/70">
                  {ev.hour}
                </span>
                <div
                  className={`flex-1 rounded-[20px] border-[1.5px] border-[#171714] p-3.5 shadow-sm ${ev.fillClass}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h4 className="font-display text-sm font-bold text-[#171714]">
                          {ev.subject}
                        </h4>
                        {ev.badge === "LIVE NOW" && (
                          <span className="flex items-center gap-1 rounded-full bg-[#171714] px-2 py-0.5 text-[9px] font-extrabold text-[#86EFAC]">
                            <span className="portal-live-pulse h-1.5 w-1.5 rounded-full bg-[#86EFAC]" />
                            LIVE NOW
                          </span>
                        )}
                        {ev.badge === "UP NEXT" && (
                          <span className="rounded-full border border-[#171714] bg-white px-2 py-0.5 text-[9px] font-extrabold text-[#171714]">
                            UP NEXT
                          </span>
                        )}
                      </div>
                      <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-[#171714]/70">
                        <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>
                          {ev.time} • {ev.room}
                        </span>
                      </p>
                    </div>

                    <div className="flex -space-x-1.5">
                      {ev.peers.map((peer, idx) => (
                        <span
                          key={`${ev.id}-${peer}-${idx}`}
                          className="font-display flex h-6 w-6 items-center justify-center rounded-full border border-white bg-[#171714] text-[9px] font-bold text-white"
                        >
                          {peer}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SCORES VIEW */}
      {subTab === "scores" && (
        <div className="space-y-3">
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            {SCORE_FILTERS.map((f) => {
              const active = scoreFilter === f;
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => setScoreFilter(f)}
                  className={`font-display shrink-0 rounded-full border-[1.5px] px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "border-[#171714] bg-[#171714] text-white"
                      : "border-[#171714]/25 bg-white text-[#171714] hover:border-[#171714]"
                  }`}
                >
                  {f}
                </button>
              );
            })}
          </div>

          <div className="space-y-2.5 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
            {filteredScores.map((sc) => {
              const pct = Math.round((sc.score / Math.max(1, sc.max)) * 100);
              return (
                <div
                  key={sc.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border-[1.5px] border-[#171714] bg-white p-3.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-black/10 bg-[#FAFAF8] text-[#171714]">
                      <PortalIcon name={sc.icon} className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-full bg-[#F5C518]/45 px-2 py-0.5 text-[10px] font-bold text-[#171714]">
                          {sc.category}
                        </span>
                        <span className="text-[10px] font-semibold text-black/45">
                          {sc.date}
                        </span>
                      </div>
                      <h4 className="font-display mt-0.5 truncate text-sm font-bold text-[#171714]">
                        {sc.title}
                      </h4>
                      <p className="text-[11px] text-black/55">{sc.subject}</p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="flex items-center justify-end gap-1">
                      {sc.trend === "up" && (
                        <TrendingUp
                          className="h-3.5 w-3.5 text-[#15803D]"
                          aria-hidden="true"
                        />
                      )}
                      {sc.trend === "down" && (
                        <TrendingDown
                          className="h-3.5 w-3.5 text-[#F43F5E]"
                          aria-hidden="true"
                        />
                      )}
                      {sc.trend === "same" && (
                        <Minus
                          className="h-3.5 w-3.5 text-black/35"
                          aria-hidden="true"
                        />
                      )}
                      <span className="font-display text-base font-bold tabular-nums text-[#171714]">
                        {sc.score}/{sc.max}
                      </span>
                    </div>
                    <span className="rounded-full bg-[#86EFAC]/45 px-2 py-0.5 text-[10px] font-bold tabular-nums text-[#15803D]">
                      {pct}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* OFFICIAL REPORT CARD VIEW */}
      {subTab === "report" && reportCard && (
        <div className="space-y-3.5">
          <div className="grid max-w-md grid-cols-3 gap-1.5">
            {TERMS.map((t) => {
              const active = selectedTerm === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSelectedTerm(t)}
                  className={`font-display rounded-full border-[1.5px] py-1.5 text-xs font-semibold transition ${
                    active
                      ? "border-[#171714] bg-[#F5C518] text-[#171714]"
                      : "border-black/15 bg-white text-black/60 hover:border-[#171714]/40"
                  }`}
                >
                  {t}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Hero Summary + Remark */}
            <div className="space-y-3.5 lg:col-span-5">
              <div className="space-y-3 rounded-[24px] bg-[#171714] p-4 text-white">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#F5C518]">
                      {student.school} • {selectedTerm}
                    </span>
                    <h3 className="font-display mt-0.5 text-lg font-bold">
                      Official Report Sheet
                    </h3>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F5C518] text-[#171714]">
                    <Award className="h-5 w-5" aria-hidden="true" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-2xl bg-white/10 p-3">
                    <p className="text-[10px] font-semibold text-white/75">
                      Overall Average
                    </p>
                    <p className="font-display mt-0.5 text-2xl font-bold tabular-nums text-[#F5C518]">
                      {reportCard.average}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/10 p-3">
                    <p className="text-[10px] font-semibold text-white/75">
                      Class Position
                    </p>
                    <p className="font-display mt-0.5 text-2xl font-bold tabular-nums text-[#86EFAC]">
                      {reportCard.position}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[#171714]/15 bg-[#FED7AA]/50 p-3.5">
                <p className="mb-1 text-[10px] font-extrabold uppercase tracking-wider text-black/55">
                  Principal&apos;s Remark
                </p>
                <p className="text-xs font-medium leading-relaxed text-[#171714]">
                  {reportCard.remark}
                </p>
              </div>

              <button
                type="button"
                onClick={handleShareReportCard}
                className="font-display flex w-full items-center justify-center gap-2 rounded-full bg-[#171714] py-3.5 text-sm font-bold text-white transition active:scale-95"
              >
                <Share2 className="h-4 w-4 text-[#F5C518]" aria-hidden="true" />
                <span>Share Result</span>
              </button>
            </div>

            {/* Subject Breakdown Table */}
            <div className="overflow-hidden rounded-2xl border-[1.5px] border-[#171714] bg-white lg:col-span-7 lg:self-start">
              <div className="grid grid-cols-12 border-b border-black/10 bg-[#FAFAF8] px-3 py-2 text-[10px] font-bold text-[#171714]/70">
                <span className="col-span-5">Subject</span>
                <span className="col-span-2 text-center">CA</span>
                <span className="col-span-2 text-center">Exam</span>
                <span className="col-span-3 text-right">Total</span>
              </div>
              {reportCard.rows.map((r) => (
                <div
                  key={r.subject}
                  className="grid grid-cols-12 items-center border-b border-black/5 px-3 py-2.5 text-xs tabular-nums last:border-0"
                >
                  <span className="font-display col-span-5 font-bold text-[#171714]">
                    {r.subject}
                  </span>
                  <span className="col-span-2 text-center font-medium text-black/65">
                    {r.ca}
                  </span>
                  <span className="col-span-2 text-center font-medium text-black/65">
                    {r.exam}
                  </span>
                  <div className="col-span-3 flex items-center justify-end gap-1.5">
                    <span className="font-display font-bold text-[#171714]">
                      {r.total}
                    </span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                        r.grade === "A1"
                          ? "bg-[#86EFAC]/50 text-[#15803D]"
                          : "bg-[#F5C518]/45 text-[#171714]"
                      }`}
                    >
                      {r.grade}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
