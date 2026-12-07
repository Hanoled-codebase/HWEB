"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Calendar, FileText, Play, Swords, Target } from "lucide-react";
import { HeaderBellButton } from "./PortalHeader";
import { useStudentPortal } from "./StudentPortalProvider";

/**
 * Geometric tactile vector Trophy & Challenge emblem in the exact portal palette
 * (#F5C518 Gold, #171714 Charcoal ink, #86EFAC Mint, #F9A8D4 Soft Pink).
 */
function ChallengeTrophyArt() {
  return (
    <svg
      viewBox="0 0 132 132"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="h-full w-full drop-shadow-[0_6px_0_rgba(23,23,20,0.14)]"
    >
      {/* Background geometric medal disc */}
      <circle cx="68" cy="64" r="46" fill="#FFFFFF" fillOpacity="0.45" />
      <circle
        cx="68"
        cy="64"
        r="38"
        stroke="#171714"
        strokeWidth="2"
        strokeDasharray="5 5"
        strokeOpacity="0.22"
      />

      {/* Mint laurel / victory accent left */}
      <path
        d="M20 74C16 62 20 48 30 42C29 53 31 63 38 71L20 74Z"
        fill="#86EFAC"
        stroke="#171714"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Soft pink victory banner accent right */}
      <path
        d="M114 52C118 64 114 77 104 84C105 73 103 63 96 55L114 52Z"
        fill="#F9A8D4"
        stroke="#171714"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {/* Trophy left & right handles */}
      <path
        d="M42 42H30C28 56 34 66 46 68"
        stroke="#171714"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M42 42H30C28 56 34 66 46 68"
        stroke="#F5C518"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M90 42H102C104 56 98 66 86 68"
        stroke="#171714"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M90 42H102C104 56 98 66 86 68"
        stroke="#F5C518"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Trophy stem */}
      <rect
        x="59"
        y="76"
        width="14"
        height="18"
        rx="3"
        fill="#F5C518"
        stroke="#171714"
        strokeWidth="2.8"
      />

      {/* Trophy cup body */}
      <path
        d="M41 34H91V54C91 69 80 80 66 80C52 80 41 69 41 54V34Z"
        fill="#F5C518"
        stroke="#171714"
        strokeWidth="3"
        strokeLinejoin="round"
      />

      {/* Gloss highlight on cup */}
      <path
        d="M49 42V54C49 61 52 67 57 70"
        stroke="#FFFFFF"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeOpacity="0.8"
      />

      {/* Center challenge badge inside cup */}
      <circle
        cx="66"
        cy="54"
        r="11"
        fill="#171714"
      />
      <path
        d="M66 47L68.2 51.5L73 52.2L69.5 55.6L70.3 60.3L66 58.1L61.7 60.3L62.5 55.6L59 52.2L63.8 51.5L66 47Z"
        fill="#F5C518"
      />

      {/* Dark pedestal base */}
      <rect
        x="44"
        y="93"
        width="44"
        height="11"
        rx="5.5"
        fill="#171714"
      />
      <rect
        x="38"
        y="102"
        width="56"
        height="9"
        rx="4.5"
        fill="#171714"
      />
      {/* Gold nameplate strip */}
      <rect x="55" y="96.5" width="22" height="4" rx="2" fill="#F5C518" />

      {/* Top crown/bolt accent */}
      <path
        d="M66 15L70 25H62L66 15Z"
        fill="#86EFAC"
        stroke="#171714"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="88" cy="24" r="4" fill="#F9A8D4" stroke="#171714" strokeWidth="2" />
      <circle cx="44" cy="25" r="3.5" fill="#BAE6FD" stroke="#171714" strokeWidth="2" />
    </svg>
  );
}

export function HomeView() {
  const {
    student,
    academics,
    cbtChallenges,
    navigateToTab,
    setProfileOpen,
    setActiveExamModalId,
    setCreateChallengeModalOpen,
  } = useStudentPortal();

  const weekDays = academics.homeWeekDays;
  const todayDay = useMemo(() => {
    const todayDateStr = String(new Date().getDate());
    return weekDays.find((d) => d.date === todayDateStr) ?? weekDays[0];
  }, [weekDays]);

  const [selectedDayKey, setSelectedDayKey] = useState<string>("");

  const activeDay = useMemo(
    () =>
      weekDays.find((d) => d.key === selectedDayKey) ??
      todayDay ??
      weekDays[0],
    [selectedDayKey, todayDay, weekDays],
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
    0,
  );

  const heroChallenge = cbtChallenges[0];
  const heroPeers = heroChallenge?.peers ?? [];
  const heroExtraCount = Math.max(
    0,
    (heroChallenge?.participants ?? 0) - heroPeers.length,
  );

  const handleLeftCardClick = () => {
    if (leftCard.examId) {
      setActiveExamModalId(leftCard.examId);
    } else {
      navigateToTab("practice", "syllabus");
    }
  };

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

        <div className="text-center lg:mr-auto lg:ml-3 lg:text-left">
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
          {/* Daily Challenge Hero Card (#C4B5FD Soft Lavender + Vector Trophy Illustration) */}
          <div className="portal-bento-card relative w-full overflow-hidden rounded-[26px] border-[1.5px] border-[#171714] bg-[#C4B5FD] p-5 text-left shadow-sm lg:p-6">
            <button
              type="button"
              onClick={() => navigateToTab("ranks", "list")}
              className="relative z-10 block w-full max-w-[65%] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] focus-visible:ring-offset-2 rounded-2xl"
            >
              <span className="inline-flex items-center gap-1 rounded-full border border-[#171714] bg-[#F5C518] px-2.5 py-0.5 text-[10px] font-extrabold text-[#171714]">
                LIVE CBT ARENA
              </span>
              <h2 className="font-display mt-2 text-[24px] font-bold leading-[1.08] text-[#171714] lg:text-[28px]">
                Daily
                <br />
                challenge
              </h2>
              <p className="mt-1.5 text-[11px] font-semibold leading-snug text-[#171714]/80 lg:text-xs">
                {heroChallenge
                  ? `${heroChallenge.shortName} • ${heroChallenge.examBoard ?? "WAEC"} sprint`
                  : "Battle classmates or friends across Hanoled schools"}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                {heroPeers.length > 0 ? (
                  <div className="flex items-center -space-x-2">
                    {heroPeers.map((initials, idx) => {
                      const bg =
                        idx === 0
                          ? "bg-[#F5C518]"
                          : idx === 1
                            ? "bg-[#86EFAC]"
                            : "bg-[#F9A8D4]";
                      return (
                        <span
                          key={`${initials}-${idx}`}
                          className={`font-display flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#C4B5FD] text-[10px] font-bold text-[#171714] ${bg}`}
                        >
                          {initials}
                        </span>
                      );
                    })}
                    {heroExtraCount > 0 && (
                      <span className="font-display flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#C4B5FD] bg-[#171714] text-[10px] font-bold text-white">
                        +{heroExtraCount}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="font-display rounded-full bg-[#171714] px-3 py-1 text-[11px] font-bold text-[#F5C518]">
                    Play Sprint
                  </span>
                )}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setCreateChallengeModalOpen(true)}
              className="font-display relative z-10 mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-full border-[1.5px] border-[#171714] bg-white px-3.5 py-1.5 text-[11px] font-bold text-[#171714] shadow-xs transition hover:bg-[#FAFAF8] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714]"
            >
              <Swords className="h-3.5 w-3.5 text-[#171714]" aria-hidden="true" />
              <span>Challenge a Friend</span>
            </button>

            {/* Geometric Trophy Illustration */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-2 top-1/2 h-32 w-32 -translate-y-1/2 sm:right-4 sm:h-36 sm:w-36 lg:right-5 lg:h-40 lg:w-40"
            >
              <ChallengeTrophyArt />
            </div>
          </div>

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
              {/* Left Tall Gold Exam / Focus Card */}
              <button
                type="button"
                onClick={handleLeftCardClick}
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
                School CBT Queue
              </span>
            )}
          </div>

          {academics.incomingExams.length > 0 ? (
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
                      className="w-full rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] focus-visible:ring-offset-2"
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
          ) : (
            <div className="portal-task-card space-y-3 bg-white p-5 text-center">
              <p className="font-display text-sm font-bold text-[#171714]">
                No school CBT exams assigned right now
              </p>
              <p className="text-xs text-[#171714]/70">
                Stay sharp with WAEC, NECO &amp; JAMB questions from HQB or challenge your classmates.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => navigateToTab("practice", "syllabus")}
                  className="font-display min-h-11 rounded-full bg-[#171714] px-4 py-2 text-xs font-bold text-white transition active:scale-95"
                >
                  Practice HQB
                </button>
                <button
                  type="button"
                  onClick={() => setCreateChallengeModalOpen(true)}
                  className="font-display min-h-11 rounded-full border-[1.5px] border-[#171714] bg-[#F5C518] px-4 py-2 text-xs font-bold text-[#171714] transition active:scale-95"
                >
                  Challenge Friends
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
