"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Calendar, FileText, Play, Swords, Target } from "lucide-react";
import { HeaderBellButton } from "./PortalHeader";
import { useStudentPortal } from "./StudentPortalProvider";

export function HomeView() {
  const {
    student,
    academics,
    navigateToTab,
    setProfileOpen,
    setActiveExamModalId,
  } = useStudentPortal();

  const weekDays = academics.homeWeekDays;
  const [selectedDayKey, setSelectedDayKey] = useState<string>(
    weekDays[1]?.key ?? weekDays[0]?.key ?? "Mon 7"
  );

  const activeDay = useMemo(
    () => weekDays.find((d) => d.key === selectedDayKey) ?? weekDays[1] ?? weekDays[0],
    [selectedDayKey, weekDays]
  );

  const todayLabel = useMemo(() => {
    const now = new Date();
    return now.toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  }, []);

  if (!activeDay) return null;

  const { left: leftCard, right: rightCard } = activeDay;
  const liveAssignedCount = academics.incomingExams.reduce(
    (acc, ex) => (ex.isLiveAssigned ? acc + 1 : acc),
    0
  );

  return (
    <div className="portal-animate-view space-y-4 lg:space-y-6">
      {/* Top Header */}
      <header className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={() => setProfileOpen(true)}
          aria-label={`Open profile for ${student.name}`}
          className="font-display flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#171714] bg-[#F5C518] text-sm font-bold text-[#171714] shadow-sm transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] focus-visible:ring-offset-2"
        >
          {student.initials}
        </button>

        <div className="text-center lg:text-left lg:mr-auto lg:ml-3">
          <h1 className="font-display text-base font-bold leading-tight text-[#171714] lg:text-2xl">
            Hello, {student.firstName}
          </h1>
          <p className="text-xs font-medium text-[#171714]/70 lg:text-sm">
            {todayLabel} • {student.school}
          </p>
        </div>

        <HeaderBellButton />
      </header>

      {/* Main Responsive Layout: stacked mobile -> 12-col desktop bento */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-6">
        {/* Left/Primary Column */}
        <div className="space-y-4 lg:col-span-7 lg:space-y-5">
          {/* Daily Challenge Hero Card (#C4B5FD Soft Lavender + Pure-CSS 3D Rings) */}
          <button
            type="button"
            onClick={() => navigateToTab("ranks", "list")}
            className="portal-bento-card relative w-full overflow-hidden rounded-[26px] border-[1.5px] border-[#171714] bg-[#C4B5FD] p-5 text-left shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] focus-visible:ring-offset-2 lg:p-6"
          >
            <div className="relative z-10 max-w-[65%]">
              <h2 className="font-display text-[24px] font-bold leading-[1.08] text-[#171714] lg:text-[28px]">
                Daily
                <br />
                challenge
              </h2>
              <p className="mt-1.5 text-[11px] font-semibold leading-snug text-[#171714]/75 lg:text-xs">
                Complete your CBT sprint before 09:00 PM
              </p>
              <div className="mt-4 flex items-center -space-x-2">
                <span className="font-display flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#C4B5FD] bg-[#F5C518] text-[10px] font-bold text-[#171714]">
                  CO
                </span>
                <span className="font-display flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#C4B5FD] bg-[#86EFAC] text-[10px] font-bold text-[#171714]">
                  IM
                </span>
                <span className="font-display flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#C4B5FD] bg-[#F9A8D4] text-[10px] font-bold text-[#171714]">
                  EN
                </span>
                <span className="font-display flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#C4B5FD] bg-[#171714] text-[10px] font-bold text-white">
                  +18
                </span>
              </div>
            </div>

            {/* Pure-CSS 3D Stacked Rings */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-2 top-1/2 h-28 w-28 -translate-y-1/2 lg:right-5 lg:scale-110"
            >
              <div className="portal-geo-ring right-1 top-0 h-14 w-14 border-[10px] border-[#F5C518]" />
              <div className="portal-geo-ring right-12 top-7 h-12 w-12 border-[9px] border-[#171714]" />
              <div className="portal-geo-ring bottom-1 right-3 h-12 w-12 border-[9px] border-[#86EFAC]" />
              <div className="portal-geo-ring bottom-2 right-14 h-9 w-9 border-[7px] border-[#F9A8D4]" />
            </div>
          </button>

          {/* Interactive 7-Day Horizontal Week Strip */}
          <div
            role="tablist"
            aria-label="Weekly schedule selector"
            className="grid grid-cols-7 gap-1.5"
          >
            {weekDays.map((d) => {
              const active = d.key === activeDay.key;
              return (
                <button
                  key={d.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedDayKey(d.key)}
                  className={`flex flex-col items-center justify-center rounded-full py-2.5 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] ${
                    active
                      ? "scale-[1.03] bg-[#171714] text-white shadow-md"
                      : "border border-black/10 bg-white text-[#171714] hover:border-black/30"
                  }`}
                >
                  <span
                    className={`mb-1 h-1 w-1 rounded-full ${
                      d.hasEventDot
                        ? active
                          ? "bg-[#F5C518]"
                          : "bg-[#171714]"
                        : "bg-transparent"
                    }`}
                  />
                  <span
                    className={`text-[10px] font-semibold ${
                      active ? "text-white/80" : "text-[#171714]/70"
                    }`}
                  >
                    {d.day}
                  </span>
                  <span className="font-display mt-0.5 text-xs font-bold tabular-nums">
                    {d.date}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Your Plan Asymmetric 2-Column Bento Grid */}
          <section aria-labelledby="home-plan-heading">
            <h3
              id="home-plan-heading"
              className="font-display mb-2.5 text-lg font-bold text-[#171714]"
            >
              Your plan
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {/* Left Tall Gold Exam Card */}
              <button
                type="button"
                onClick={() => setActiveExamModalId(leftCard.examId)}
                className="portal-bento-card flex min-h-[214px] flex-col justify-between border-[1.5px] border-[#171714] bg-[#F5C518] p-4 text-left shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] focus-visible:ring-offset-2"
              >
                <div>
                  <span className="inline-block rounded-full bg-white/55 px-2.5 py-1 text-[10px] font-bold text-[#171714]">
                    {leftCard.tag}
                  </span>
                  <h4 className="font-display mt-3 text-[17px] font-bold leading-snug text-[#171714]">
                    {leftCard.title}
                  </h4>
                  <div className="mt-2 space-y-0.5 text-[11px] font-medium text-[#171714]/80">
                    <p>{leftCard.date}</p>
                    <p>{leftCard.time}</p>
                    <p>{leftCard.room}</p>
                  </div>
                </div>

                <div className="mt-2 flex items-center gap-2 border-t border-[#171714]/15 pt-3">
                  <span className="font-display flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#171714] text-[10px] font-bold text-[#F5C518]">
                    {leftCard.initials}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[9px] font-semibold leading-none text-[#171714]/65">
                      {leftCard.role}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] font-bold text-[#171714]">
                      {leftCard.person}
                    </p>
                  </div>
                </div>
              </button>

              {/* Right Column: Sky Blue Next Class + Soft Pink Quick Jump */}
              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => navigateToTab("academics", "timetable")}
                  className="portal-bento-card relative flex-1 overflow-hidden border-[1.5px] border-[#171714] bg-[#BAE6FD] p-4 text-left shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] focus-visible:ring-offset-2"
                >
                  <span className="inline-block rounded-full bg-white/60 px-2.5 py-1 text-[10px] font-bold text-[#171714]">
                    {rightCard.tag}
                  </span>
                  <h4 className="font-display mt-2 text-base font-bold leading-snug text-[#171714]">
                    {rightCard.title}
                  </h4>
                  <div className="mt-1.5 space-y-0.5 text-[11px] font-medium text-[#171714]/75">
                    <p>{rightCard.date}</p>
                    <p>{rightCard.time}</p>
                    <p>{rightCard.room}</p>
                  </div>
                  <div
                    aria-hidden="true"
                    className="absolute -bottom-3 -right-3 h-10 w-10 rounded-full bg-white/40"
                  />
                </button>

                <div className="portal-bento-card flex items-center justify-between border-[1.5px] border-[#171714] bg-[#F9A8D4] p-2.5 shadow-sm">
                  <button
                    type="button"
                    onClick={() => navigateToTab("practice", "syllabus")}
                    aria-label="Practice"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-[#171714] bg-white text-[#171714] transition active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714]"
                  >
                    <Target className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateToTab("ranks", "list")}
                    aria-label="Challenges"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-[#171714] bg-white text-[#171714] transition active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714]"
                  >
                    <Swords className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateToTab("academics", "report")}
                    aria-label="Report Card"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-[#171714] bg-white text-[#171714] transition active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714]"
                  >
                    <FileText className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column on Desktop / Horizontal Scrollable Strip on Mobile: Incoming Exams */}
        <section
          aria-labelledby="incoming-exams-heading"
          className="lg:col-span-5"
        >
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 lg:mb-3">
            <h3
              id="incoming-exams-heading"
              className="font-display text-base font-bold text-[#171714] lg:text-lg"
            >
              Incoming Exams
            </h3>
            {liveAssignedCount > 0 ? (
              <span className="font-display rounded-full border border-[#171714] bg-[#F5C518] px-2.5 py-0.5 text-[11px] font-bold text-[#171714]">
                {liveAssignedCount}{" "}
                {liveAssignedCount === 1
                  ? "exam waiting for you"
                  : "exams waiting for you"}
              </span>
            ) : (
              <span className="text-[11px] font-semibold text-[#171714]/70">
                Tap to prep
              </span>
            )}
          </div>

          <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1 lg:grid lg:grid-cols-1 lg:gap-3 lg:overflow-visible">
            {academics.incomingExams.map((ex) => {
              const doneCount = ex.checklist.filter((c) => c.done).length;
              return (
                <div
                  key={ex.id}
                  className="portal-task-card flex min-w-[220px] shrink-0 flex-col justify-between gap-2.5 bg-white p-3 text-left lg:min-w-0 lg:p-4"
                >
                  <button
                    type="button"
                    onClick={() => setActiveExamModalId(ex.id)}
                    className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] focus-visible:ring-offset-2 rounded-xl"
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold text-[#171714] ${ex.pillBgClass}`}
                      >
                        {ex.countdown}
                      </span>
                      <span className="text-[10px] font-bold tabular-nums text-[#171714]/70">
                        {ex.board} • {doneCount}/{ex.checklist.length}
                      </span>
                    </div>
                    <h4 className="font-display text-sm font-bold text-[#171714] lg:text-base">
                      {ex.title}
                    </h4>
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#171714]/70">
                      <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {ex.date} • {ex.venue}
                      </span>
                    </p>
                  </button>

                  {ex.startHref && (
                    <div className="flex items-center justify-between gap-2 border-t border-black/10 pt-2.5">
                      <span className="text-[11px] font-semibold text-[#171714]/70">
                        Assigned School CBT
                      </span>
                      <Link
                        href={ex.startHref}
                        className="font-display inline-flex min-h-9 pointer-coarse:min-h-11 items-center gap-1.5 rounded-full bg-[#171714] px-4 py-1.5 text-xs font-bold text-white transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] focus-visible:ring-offset-2"
                      >
                        <Play
                          className="h-3 w-3 fill-[#F5C518] text-[#F5C518]"
                          aria-hidden="true"
                        />
                        <span>Start</span>
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
