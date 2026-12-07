import { apiFetch } from "@/lib/api";
import { cbtApi } from "@/lib/api-cbt";
import { examStartHref, pendingSchoolExams } from "@/lib/student-pending-exams";
import type { AssignedExam } from "@/components/cbt/ExamCard";
import {
  MOCK_HOME_WEEK_DAYS,
  MOCK_INCOMING_EXAMS,
  MOCK_OFFICIAL_ACADEMICS,
  MOCK_REPORT_CARDS,
  MOCK_SCHOOL_SCORES,
  MOCK_TIMETABLE,
} from "@/lib/mock/student-portal";
import type {
  IncomingExam,
  OfficialAcademicsData,
  PortalIconName,
  PracticeSubject,
  ReportCardRow,
  ScoreCategory,
  SchoolScore,
  TermLabel,
  TermReportCard,
  TimetableSlot,
  WeekdayShort,
} from "@/types/student-portal";

interface LiveTimetableDay {
  day: string;
  dayIndex: number;
  slots: Array<{
    id: string;
    startTime: string;
    endTime: string;
    subject: string;
    room?: string | null;
    teacher?: string | null;
  }>;
}

interface LiveTimetableResponse {
  days?: LiveTimetableDay[];
}

interface LiveResultsResponse {
  subjects?: Array<{
    spreadsheetId: string;
    subject: { id: string; name: string };
    totalScore: number;
    maxScore?: number | null;
    percentage?: number | null;
    assessments?: Array<{
      name: string;
      total: number;
      score: number | string | null;
      percentage: number | null;
    }>;
  }>;
  termResults?: Array<{
    id: string;
    term: string;
    totalScore: number;
    grade: string;
    position: number | null;
  }>;
}

const WEEKDAY_KEYS: readonly WeekdayShort[] = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const SLOT_FILLS = [
  "bg-[#C4B5FD]",
  "bg-[#86EFAC]",
  "bg-[#BAE6FD]",
  "bg-[#F5C518]",
  "bg-[#F9A8D4]",
  "bg-white",
] as const;

function subjectToIcon(subject: string): PortalIconName {
  const lower = subject.toLowerCase();
  if (lower.includes("math")) return "calculator";
  if (lower.includes("phys")) return "atom";
  if (lower.includes("chem")) return "flask-conical";
  if (lower.includes("bio")) return "dna";
  return "book-open";
}

function subjectToPracticeSubject(subject: string): PracticeSubject {
  const lower = subject.toLowerCase();
  if (lower.includes("math")) return "Mathematics";
  if (lower.includes("phys")) return "Physics";
  if (lower.includes("chem")) return "Chemistry";
  if (lower.includes("bio")) return "Biology";
  return "English";
}

function formatHourLabel(time24: string): string {
  const [hStr] = time24.split(":");
  const h = Number(hStr);
  if (!Number.isFinite(h)) return time24;
  if (h === 0) return "12 am";
  if (h < 12) return `${h} am`;
  if (h === 12) return "12 pm";
  return `${h - 12} pm`;
}

function gradeFromScore(score: number): string {
  if (score >= 80) return "A1";
  if (score >= 70) return "B2";
  if (score >= 65) return "B3";
  if (score >= 60) return "C4";
  if (score >= 55) return "C5";
  if (score >= 50) return "C6";
  if (score >= 45) return "D7";
  if (score >= 40) return "E8";
  return "F9";
}

function classifyScoreCategory(name: string): ScoreCategory {
  const lower = name.toLowerCase();
  if (lower.includes("ca 1") || lower.includes("ca1") || lower.includes("first")) return "CA 1";
  if (lower.includes("ca 2") || lower.includes("ca2") || lower.includes("second")) return "CA 2";
  if (lower.includes("exam") || lower.includes("mock") || lower.includes("term")) return "Exam";
  return "Quiz";
}

function mapLiveTimetable(
  raw: LiveTimetableResponse | null
): Record<WeekdayShort, TimetableSlot[]> | null {
  if (!raw?.days || raw.days.length === 0) return null;

  const result: Record<WeekdayShort, TimetableSlot[]> = {
    Mon: [],
    Tue: [],
    Wed: [],
    Thu: [],
    Fri: [],
  };

  let totalMapped = 0;
  for (let i = 0; i < raw.days.length; i++) {
    const dayObj: LiveTimetableDay = raw.days[i];
    const shortKey: WeekdayShort | undefined =
      WEEKDAY_KEYS[dayObj.dayIndex] ??
      WEEKDAY_KEYS.find((k) =>
        dayObj.day.toLowerCase().startsWith(k.toLowerCase())
      );
    if (!shortKey || !Array.isArray(dayObj.slots)) continue;

    result[shortKey] = dayObj.slots.map((slot, idx) => {
      totalMapped += 1;
      const teacherInitials = slot.teacher
        ? slot.teacher
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((p: string) => p[0]?.toUpperCase() ?? "")
            .join("")
        : "CL";
      return {
        id: slot.id,
        hour: formatHourLabel(slot.startTime),
        subject: slot.subject,
        time: `${slot.startTime}–${slot.endTime}`,
        room: slot.room || "Classroom",
        fillClass: SLOT_FILLS[idx % SLOT_FILLS.length],
        badge: idx === 0 ? "LIVE NOW" : idx === 1 ? "UP NEXT" : null,
        peers: [teacherInitials || "CL"],
      };
    });
  }

  if (totalMapped === 0) return null;

  // Backfill any empty weekdays cleanly with mock slots so every weekday tab renders nicely
  for (const dayKey of WEEKDAY_KEYS) {
    if (result[dayKey].length === 0) {
      result[dayKey] = MOCK_TIMETABLE[dayKey];
    }
  }
  return result;
}

function mapLiveScoresAndReport(raw: LiveResultsResponse | null): {
  scores: SchoolScore[] | null;
  reportCards: Record<TermLabel, TermReportCard> | null;
} {
  if (!raw?.subjects || raw.subjects.length === 0) {
    return { scores: null, reportCards: null };
  }

  const mappedScores: SchoolScore[] = [];
  const rows: ReportCardRow[] = [];

  for (let i = 0; i < raw.subjects.length; i++) {
    const subj = raw.subjects[i];
    const subjectName = subj.subject?.name || "Subject";
    const total = Math.round(subj.totalScore ?? 0);
    const caApprox = Math.min(40, Math.round(total * 0.4));
    const examApprox = Math.max(0, total - caApprox);

    rows.push({
      subject: subjectName,
      ca: caApprox,
      exam: examApprox,
      total,
      grade: gradeFromScore(total),
    });

    if (Array.isArray(subj.assessments)) {
      for (let j = 0; j < subj.assessments.length; j++) {
        const a = subj.assessments[j];
        const numericScore = typeof a.score === "number" ? a.score : Number(a.score);
        if (!Number.isFinite(numericScore)) continue;
        const max = a.total > 0 ? a.total : 20;
        const pct = Math.round((numericScore / max) * 100);
        mappedScores.push({
          id: `${subj.spreadsheetId}-${j}`,
          title: a.name || `${subjectName} Assessment`,
          subject: subjectName,
          icon: subjectToIcon(subjectName),
          score: numericScore,
          max,
          date: "Current Term",
          category: classifyScoreCategory(a.name || ""),
          trend: pct >= 75 ? "up" : pct < 60 ? "down" : "same",
        });
      }
    }
  }

  const avg =
    rows.length > 0
      ? (rows.reduce((sum, r) => sum + r.total, 0) / rows.length).toFixed(1)
      : "0.0";
  const latestPos = raw.termResults?.[0]?.position;

  const liveReportCards: Record<TermLabel, TermReportCard> = {
    ...MOCK_REPORT_CARDS,
    "2nd Term": {
      average: `${avg}%`,
      position: latestPos ? `#${latestPos}` : MOCK_REPORT_CARDS["2nd Term"].position,
      remark: MOCK_REPORT_CARDS["2nd Term"].remark,
      rows: rows.length > 0 ? rows : MOCK_REPORT_CARDS["2nd Term"].rows,
    },
  };

  return {
    scores: mappedScores.length > 0 ? mappedScores : null,
    reportCards: rows.length > 0 ? liveReportCards : null,
  };
}

function mapLivePendingExams(exams: AssignedExam[]): IncomingExam[] | null {
  if (exams.length === 0) return null;
  const pillBgs = ["bg-[#F5C518]", "bg-[#C4B5FD]", "bg-[#BAE6FD]"] as const;

  return exams.slice(0, 6).map((ex, idx) => {
    const subj = subjectToPracticeSubject(ex.title || "Mathematics");
    const scheduled = ex.startDate ? new Date(ex.startDate) : null;
    const validDate = scheduled && !Number.isNaN(scheduled.getTime()) ? scheduled : null;
    const daysDiff = validDate
      ? Math.max(0, Math.ceil((validDate.getTime() - Date.now()) / 86_400_000))
      : idx + 2;
    const normalizedBoard =
      ex.ssceBoard?.toUpperCase() === "JAMB"
        ? "JAMB"
        : ex.ssceBoard?.toUpperCase() === "NECO"
          ? "NECO"
          : "WAEC";

    return {
      id: ex.id,
      title: ex.title || `${subj} CBT Exam`,
      board: normalizedBoard,
      subject: subj,
      countdown: daysDiff === 0 ? "Today" : daysDiff === 1 ? "Tomorrow" : `In ${daysDiff} days`,
      date: validDate
        ? validDate.toLocaleDateString("en-GB", {
            weekday: "short",
            day: "numeric",
            month: "short",
          })
        : "Scheduled",
      time: validDate
        ? validDate.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })
        : `${ex.duration ?? 45} mins`,
      venue: "School CBT Hall",
      pillBgClass: pillBgs[idx % pillBgs.length],
      isLiveAssigned: true,
      startHref: examStartHref(ex.id),
      checklist: [
        { id: `${ex.id}-c1`, text: `Revise core ${subj} syllabus topics`, done: false },
        { id: `${ex.id}-c2`, text: `Practice 10 ${subj} HQB objective MCQs`, done: false },
        { id: `${ex.id}-c3`, text: "Verify exam passkey & CBT instructions", done: false },
      ],
    };
  });
}

/**
 * Fetches live Official School Academics (timetable, scores, report card, assigned school exams)
 * from Hanoled & HCBT APIs in parallel with non-blocking fallback to typed prototype data.
 */
export async function fetchHybridOfficialAcademics(
  slug: string
): Promise<OfficialAcademicsData> {
  if (!slug) return MOCK_OFFICIAL_ACADEMICS;

  const [timetableRes, resultsRes, assignedRes] = await Promise.allSettled([
    apiFetch<LiveTimetableResponse>(`/student/${encodeURIComponent(slug)}/timetable`, {
      showErrorToast: false,
    }),
    apiFetch<LiveResultsResponse>(`/student/${encodeURIComponent(slug)}/results`, {
      showErrorToast: false,
    }),
    cbtApi.getAssignedExams(slug) as Promise<{ schoolExams?: AssignedExam[] }>,
  ]);

  const liveTimetable =
    timetableRes.status === "fulfilled" ? mapLiveTimetable(timetableRes.value) : null;
  const liveScoresBundle =
    resultsRes.status === "fulfilled"
      ? mapLiveScoresAndReport(resultsRes.value)
      : { scores: null, reportCards: null };
  const livePending =
    assignedRes.status === "fulfilled"
      ? mapLivePendingExams(pendingSchoolExams(assignedRes.value?.schoolExams ?? []))
      : null;

  const liveCount =
    (liveTimetable ? 1 : 0) +
    (liveScoresBundle.scores ? 1 : 0) +
    (liveScoresBundle.reportCards ? 1 : 0) +
    (livePending ? 1 : 0);

  return {
    timetable: liveTimetable ?? MOCK_TIMETABLE,
    schoolScores: liveScoresBundle.scores ?? MOCK_SCHOOL_SCORES,
    reportCards: liveScoresBundle.reportCards ?? MOCK_REPORT_CARDS,
    incomingExams: livePending ?? MOCK_INCOMING_EXAMS,
    homeWeekDays: MOCK_HOME_WEEK_DAYS,
    dataSource: liveCount === 4 ? "live" : liveCount > 0 ? "hybrid" : "mock",
  };
}
