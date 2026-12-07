"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Award,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  Minus,
  Share2,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import {
  downloadReportCardPdf,
  fetchReportCardPdfBlob,
  openReportCardPdf,
  shareReportCardPdf,
} from "@/lib/report-card-download";
import {
  fetchEditionResults,
  mapSubjectsToScoresAndRows,
  type LiveResultsResponse,
} from "@/lib/student-portal-data";
import type {
  AcademicsSubTab,
  ReportCardRow,
  ResultEditionSummary,
  ScoreFilter,
  WeekdayShort,
} from "@/types/student-portal";
import { PortalHeader } from "./PortalHeader";
import { PortalIcon } from "./PortalIcon";
import { useStudentPortal } from "./StudentPortalProvider";
import { useEscapeKey } from "./useEscapeKey";

const SUB_TABS: ReadonlyArray<{ id: AcademicsSubTab; label: string }> = [
  { id: "timetable", label: "Timetable" },
  { id: "scores", label: "Scores" },
  { id: "report", label: "Report Card" },
];

const SCORE_FILTERS: readonly ScoreFilter[] = ["All", "CA 1", "CA 2", "Quiz", "Exam"];

function resolveSubTab(param: string | null): AcademicsSubTab {
  if (param === "scores" || param === "report" || param === "timetable") {
    return param;
  }
  return "timetable";
}

function buildCurrentWeekDays(): ReadonlyArray<{ key: WeekdayShort; num: string }> {
  const now = new Date();
  const mondayOffset = (now.getDay() + 6) % 7;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset);
  const keys: WeekdayShort[] = ["Mon", "Tue", "Wed", "Thu", "Fri"];
  return keys.map((key, idx) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
    return { key, num: String(d.getDate()) };
  });
}

export function AcademicsView() {
  const searchParams = useSearchParams();
  const initialTab = resolveSubTab(searchParams.get("tab"));

  const { slug, student, academics, triggerConfetti, pushLiveNotification } =
    useStudentPortal();

  const weekdays = useMemo(() => buildCurrentWeekDays(), []);
  const todayWeekday = useMemo<WeekdayShort>(() => {
    const dayIdx = (new Date().getDay() + 6) % 7;
    return weekdays[Math.min(dayIdx, 4)]?.key ?? "Mon";
  }, [weekdays]);

  const [subTab, setSubTab] = useState<AcademicsSubTab>(initialTab);
  const [selectedDay, setSelectedDay] = useState<WeekdayShort>(todayWeekday);
  const [scoreFilter, setScoreFilter] = useState<ScoreFilter>("All");

  // Live report editions & PDF preview state
  const editions = academics.resultEditions;
  const [selectedEditionKey, setSelectedEditionKey] = useState<string>("");
  const activeEdition: ResultEditionSummary | null = useMemo(
    () => editions.find((e) => e.key === selectedEditionKey) ?? editions[0] ?? null,
    [editions, selectedEditionKey],
  );

  const [editionResultsMap, setEditionResultsMap] = useState<
    Record<string, LiveResultsResponse>
  >({});
  const fetchedKeysRef = useRef<Set<string>>(new Set());

  const editionResults = activeEdition ? (editionResultsMap[activeEdition.key] ?? null) : null;
  const loadingEdition = Boolean(
    subTab === "report" && activeEdition && !editionResults,
  );

  const [pdfBusyAction, setPdfBusyAction] = useState<"view" | "download" | "share" | null>(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);

  // Keep query param navigation responsive when deep-linking while already on Academics
  const paramTab = searchParams.get("tab");
  const [lastParamTab, setLastParamTab] = useState<string | null>(paramTab);
  if (paramTab !== lastParamTab) {
    setLastParamTab(paramTab);
    if (paramTab) {
      setSubTab(resolveSubTab(paramTab));
    }
  }

  // Fetch detailed subject scores for the selected published edition (deduped via Set)
  useEffect(() => {
    if (subTab !== "report" || !activeEdition || !slug) return;
    if (fetchedKeysRef.current.has(activeEdition.key)) return;
    fetchedKeysRef.current.add(activeEdition.key);

    let cancelled = false;
    fetchEditionResults(slug, {
      academicTerm: activeEdition.academicTerm,
      academicYear: activeEdition.academicYear,
      resultType: activeEdition.resultType,
    })
      .then((res) => {
        if (!cancelled && res) {
          setEditionResultsMap((prev) => ({ ...prev, [activeEdition.key]: res }));
        }
      })
      .catch(() => {
        fetchedKeysRef.current.delete(activeEdition.key);
      });

    return () => {
      cancelled = true;
    };
  }, [activeEdition, slug, subTab]);

  // Clean up object URL when closing PDF modal or unmounting
  useEffect(() => {
    return () => {
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
    };
  }, [pdfPreviewUrl]);

  const closePdfPreview = () => {
    if (pdfPreviewUrl) {
      URL.revokeObjectURL(pdfPreviewUrl);
      setPdfPreviewUrl(null);
    }
  };

  useEscapeKey(Boolean(pdfPreviewUrl), closePdfPreview);

  const dayEvents = academics.timetable[selectedDay] ?? [];

  const filteredScores = useMemo(
    () =>
      scoreFilter === "All"
        ? academics.schoolScores
        : academics.schoolScores.filter((s) => s.category === scoreFilter),
    [academics.schoolScores, scoreFilter],
  );

  const reportRows: ReportCardRow[] = useMemo(() => {
    if (editionResults?.subjects && editionResults.subjects.length > 0) {
      return mapSubjectsToScoresAndRows(editionResults.subjects).rows;
    }
    return academics.reportCards["1st Term"]?.rows ?? [];
  }, [academics.reportCards, editionResults]);

  const reportAverage = useMemo(() => {
    if (activeEdition?.totalScore !== null && activeEdition?.totalScore !== undefined) {
      return `${Number(activeEdition.totalScore).toFixed(1)}%`;
    }
    if (reportRows.length > 0) {
      const avg = reportRows.reduce((sum, r) => sum + r.total, 0) / reportRows.length;
      return `${avg.toFixed(1)}%`;
    }
    return "—";
  }, [activeEdition, reportRows]);

  const reportPosition = useMemo(() => {
    const pos =
      editionResults?.termResults?.[0]?.position ?? activeEdition?.position ?? null;
    return pos ? `#${pos}` : "—";
  }, [activeEdition, editionResults]);

  const resolvedStudentId = editionResults?.student?.id || student.id;

  const buildPdfOptions = () => {
    if (!activeEdition || !resolvedStudentId) return null;
    return {
      orgSlug: slug,
      studentId: resolvedStudentId,
      studentName: student.name,
      term: activeEdition.academicTerm,
      academicYear: activeEdition.academicYear,
      resultType: activeEdition.resultType,
    };
  };

  const handleViewPdf = async () => {
    const opts = buildPdfOptions();
    if (!opts) return;
    setPdfBusyAction("view");
    try {
      const blob = await fetchReportCardPdfBlob(opts);
      if (blob) {
        if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
        setPdfPreviewUrl(URL.createObjectURL(blob));
      }
    } finally {
      setPdfBusyAction(null);
    }
  };

  const handleOpenFullTabPdf = async () => {
    const opts = buildPdfOptions();
    if (!opts) return;
    setPdfBusyAction("view");
    try {
      await openReportCardPdf(opts);
    } finally {
      setPdfBusyAction(null);
    }
  };

  const handleDownloadPdf = async () => {
    const opts = buildPdfOptions();
    if (!opts) return;
    setPdfBusyAction("download");
    try {
      const ok = await downloadReportCardPdf(opts);
      if (ok) {
        triggerConfetti(36);
      }
    } finally {
      setPdfBusyAction(null);
    }
  };

  const handleSharePdf = async () => {
    const opts = buildPdfOptions();
    if (!opts || !activeEdition) return;
    setPdfBusyAction("share");
    try {
      const outcome = await shareReportCardPdf(opts);
      if (outcome === "shared" || outcome === "downloaded") {
        triggerConfetti(48);
        pushLiveNotification({
          category: "Results",
          icon: "share-2",
          title: `${activeEdition.title} PDF Ready`,
          body:
            outcome === "shared"
              ? `Shared your official ${student.school} report card PDF.`
              : `Downloaded your official ${student.school} report card PDF to attach & share.`,
          meta: `Average: ${reportAverage} • Position: ${reportPosition}`,
          ctaLabel: "View Report",
          action: { type: "tab", tab: "academics", subTab: "report" },
        });
      }
    } finally {
      setPdfBusyAction(null);
    }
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
                active ? "bg-[#171714] text-white shadow-sm" : "text-[#171714]/70 hover:text-[#171714]"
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
            {weekdays.map((d) => {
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

          {dayEvents.length > 0 ? (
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
                        <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-[#171714]/75">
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
          ) : (
            <div className="rounded-[24px] border-[1.5px] border-dashed border-[#171714]/35 bg-white p-7 text-center">
              <p className="font-display text-sm font-bold text-[#171714]">
                No classes scheduled for {selectedDay}
              </p>
              <p className="mt-1 text-xs text-[#171714]/70">
                Once your school publishes a timetable for {student.classLevel}, periods appear here live.
              </p>
            </div>
          )}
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

          {filteredScores.length > 0 ? (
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
                          <span className="text-[10px] font-semibold text-[#171714]/65">
                            {sc.date}
                          </span>
                        </div>
                        <h4 className="font-display mt-0.5 truncate text-sm font-bold text-[#171714]">
                          {sc.title}
                        </h4>
                        <p className="text-[11px] text-[#171714]/70">{sc.subject}</p>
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
                            className="h-3.5 w-3.5 text-[#E11D48]"
                            aria-hidden="true"
                          />
                        )}
                        {sc.trend === "same" && (
                          <Minus
                            className="h-3.5 w-3.5 text-[#171714]/50"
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
          ) : (
            <div className="rounded-[24px] border-[1.5px] border-dashed border-[#171714]/35 bg-white p-7 text-center">
              <p className="font-display text-sm font-bold text-[#171714]">
                No assessment scores recorded yet
              </p>
              <p className="mt-1 text-xs text-[#171714]/70">
                Scores entered by your teachers in CA 1, CA 2, Quiz, or Exam spreadsheets show up here automatically.
              </p>
            </div>
          )}
        </div>
      )}

      {/* OFFICIAL REPORT CARD VIEW (100% LIVE SCHOOL RESULTS + REAL PDF VIEW & SHARE) */}
      {subTab === "report" && (
        <div className="space-y-3.5">
          {editions.length > 0 && activeEdition ? (
            <>
              {/* Live Published Edition Switcher */}
              <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                {editions.map((ed) => {
                  const active = ed.key === activeEdition.key;
                  return (
                    <button
                      key={ed.key}
                      type="button"
                      onClick={() => setSelectedEditionKey(ed.key)}
                      className={`font-display flex shrink-0 items-center gap-1.5 rounded-full border-[1.5px] px-3.5 py-2 text-xs font-semibold transition ${
                        active
                          ? "border-[#171714] bg-[#F5C518] text-[#171714]"
                          : "border-[#171714]/25 bg-white text-[#171714]/80 hover:border-[#171714]"
                      }`}
                    >
                      <span>
                        {ed.title} • {ed.academicYear}
                      </span>
                      {ed.isPublished && (
                        <span className="rounded-full bg-[#171714] px-1.5 py-0.5 text-[9px] font-bold text-[#86EFAC]">
                          PDF
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Hero Summary + Official PDF Actions */}
                <div className="space-y-3.5 lg:col-span-5">
                  <div className="space-y-3 rounded-[24px] bg-[#171714] p-4 text-white">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#F5C518]">
                          {student.school} • {activeEdition.academicYear}
                        </span>
                        <h3 className="font-display mt-0.5 text-lg font-bold">
                          {activeEdition.title}
                        </h3>
                      </div>
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F5C518] text-[#171714]">
                        <Award className="h-5 w-5" aria-hidden="true" />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-2xl bg-white/10 p-3">
                        <p className="text-[10px] font-semibold text-white/75">
                          Overall Average
                        </p>
                        <p className="font-display mt-0.5 text-2xl font-bold tabular-nums text-[#F5C518]">
                          {reportAverage}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white/10 p-3">
                        <p className="text-[10px] font-semibold text-white/75">
                          Class Position
                        </p>
                        <p className="font-display mt-0.5 text-2xl font-bold tabular-nums text-[#86EFAC]">
                          {reportPosition}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Primary Official PDF Controls: View PDF, Download PDF, Share PDF */}
                  <div className="space-y-2 rounded-[22px] border-[1.5px] border-[#171714] bg-white p-3.5">
                    <p className="font-display text-xs font-bold uppercase tracking-wider text-[#171714]/70">
                      Official Branded Report Card PDF
                    </p>
                    <button
                      type="button"
                      disabled={pdfBusyAction !== null || !resolvedStudentId}
                      onClick={() => void handleViewPdf()}
                      className="font-display flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#171714] py-3 text-sm font-bold text-white transition active:scale-95 disabled:opacity-60"
                    >
                      {pdfBusyAction === "view" ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[#F5C518]" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4 text-[#F5C518]" aria-hidden="true" />
                      )}
                      <span>View Official PDF</span>
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={pdfBusyAction !== null || !resolvedStudentId}
                        onClick={() => void handleDownloadPdf()}
                        className="font-display flex min-h-11 items-center justify-center gap-1.5 rounded-full border-[1.5px] border-[#171714] bg-[#F5C518] px-3 py-2.5 text-xs font-bold text-[#171714] transition active:scale-95 disabled:opacity-60"
                      >
                        {pdfBusyAction === "download" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>Download PDF</span>
                      </button>

                      <button
                        type="button"
                        disabled={pdfBusyAction !== null || !resolvedStudentId}
                        onClick={() => void handleSharePdf()}
                        className="font-display flex min-h-11 items-center justify-center gap-1.5 rounded-full border-[1.5px] border-[#171714] bg-[#86EFAC] px-3 py-2.5 text-xs font-bold text-[#171714] transition active:scale-95 disabled:opacity-60"
                      >
                        {pdfBusyAction === "share" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>Share PDF</span>
                      </button>
                    </div>

                    <Link
                      href={`/dashboard/school/${encodeURIComponent(slug)}/student/results`}
                      className="font-display mt-1 flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full border border-black/15 bg-[#FAFAF8] py-2 text-xs font-semibold text-[#171714] transition hover:border-[#171714]"
                    >
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open Full Results &amp; Transcript View</span>
                    </Link>
                  </div>
                </div>

                {/* Subject Breakdown Table */}
                <div className="overflow-hidden rounded-2xl border-[1.5px] border-[#171714] bg-white lg:col-span-7 lg:self-start">
                  <div className="grid grid-cols-12 border-b border-black/10 bg-[#FAFAF8] px-3 py-2 text-[10px] font-bold text-[#171714]/70">
                    <span className="col-span-5">Subject</span>
                    <span className="col-span-2 text-center">CA</span>
                    <span className="col-span-2 text-center">Exam</span>
                    <span className="col-span-3 text-right">Total</span>
                  </div>
                  {loadingEdition ? (
                    <div className="flex items-center justify-center gap-2 py-8 text-xs font-semibold text-[#171714]/70">
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Loading live subject scores…</span>
                    </div>
                  ) : reportRows.length > 0 ? (
                    reportRows.map((r) => (
                      <div
                        key={r.subject}
                        className="grid grid-cols-12 items-center border-b border-black/5 px-3 py-2.5 text-xs tabular-nums last:border-0"
                      >
                        <span className="font-display col-span-5 font-bold text-[#171714]">
                          {r.subject}
                        </span>
                        <span className="col-span-2 text-center font-medium text-[#171714]/75">
                          {r.ca}
                        </span>
                        <span className="col-span-2 text-center font-medium text-[#171714]/75">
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
                    ))
                  ) : (
                    <div className="p-6 text-center text-xs text-[#171714]/70">
                      Subject breakdown is being finalized. Tap <strong>View Official PDF</strong> above to view your published school report sheet.
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-3 rounded-[24px] border-[1.5px] border-dashed border-[#171714]/35 bg-white p-7 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border-[1.5px] border-[#171714] bg-[#F5C518]/40 text-[#171714]">
                <FileText className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[#171714]">
                  No published report cards yet
                </h3>
                <p className="mt-1 text-xs text-[#171714]/70">
                  Once {student.school} approves and publishes your term result, you can view, download, and share the official PDF here.
                </p>
              </div>
              <Link
                href={`/dashboard/school/${encodeURIComponent(slug)}/student/results`}
                className="font-display inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#171714] px-4 py-2.5 text-xs font-bold text-white transition active:scale-95"
              >
                <FileText className="h-3.5 w-3.5 text-[#F5C518]" aria-hidden="true" />
                <span>Check Full Results Page</span>
              </Link>
            </div>
          )}
        </div>
      )}

      {/* INLINE OFFICIAL REPORT CARD PDF VIEWER MODAL */}
      {pdfPreviewUrl && activeEdition && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdf-viewer-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closePdfPreview();
          }}
          className="fixed inset-0 z-[75] flex items-center justify-center bg-[#171714]/65 p-3 backdrop-blur-[2px] sm:p-5"
        >
          <div className="portal-animate-sheet flex h-[88dvh] w-full max-w-[820px] flex-col overflow-hidden rounded-[26px] border-[1.5px] border-[#171714] bg-white shadow-2xl">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-black/10 bg-[#FAFAF8] px-4 py-3">
              <div className="min-w-0">
                <h3
                  id="pdf-viewer-title"
                  className="font-display truncate text-sm font-bold text-[#171714] sm:text-base"
                >
                  {activeEdition.title} — Official PDF
                </h3>
                <p className="truncate text-[11px] font-medium text-[#171714]/70">
                  {student.school} • {student.name}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleSharePdf()}
                  aria-label="Share PDF file"
                  className="font-display inline-flex min-h-10 items-center gap-1 rounded-full border-[1.5px] border-[#171714] bg-[#86EFAC] px-3 py-1.5 text-xs font-bold text-[#171714]"
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Share PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadPdf()}
                  aria-label="Download PDF file"
                  className="font-display inline-flex min-h-10 items-center gap-1 rounded-full border-[1.5px] border-[#171714] bg-[#F5C518] px-3 py-1.5 text-xs font-bold text-[#171714]"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleOpenFullTabPdf()}
                  aria-label="Open PDF in new tab"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-black/15 bg-white text-[#171714]"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={closePdfPreview}
                  aria-label="Close PDF preview"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-black/5 text-[#171714]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-[#ECE9FC]/40">
              <iframe
                src={pdfPreviewUrl}
                title={`${activeEdition.title} Official Report Card PDF`}
                className="h-full w-full border-0"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
