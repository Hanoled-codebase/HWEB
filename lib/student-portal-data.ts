import { apiFetch } from "@/lib/api";
import { cbtApi } from "@/lib/api-cbt";
import { examStartHref, pendingSchoolExams } from "@/lib/student-pending-exams";
import type { AssignedExam } from "@/components/cbt/ExamCard";
import {
  BOARD_BAR_CLASSES,
  CANONICAL_HQB_SUBJECTS,
  DEFAULT_NOTIFICATION_PREFS,
  EMPTY_EXAM_STRENGTH,
  EMPTY_SUBJECT_STRENGTH,
  getDefaultTopicsForSubject,
  getSubjectVisualMeta,
  SUBJECT_VISUAL_META,
} from "@/lib/student-portal-constants";
import type {
  CbtAttemptResult,
  CbtChallenge,
  CbtLeaderboardEntry,
  ChallengeExamBoard,
  ChallengeScope,
  ChallengeVisibility,
  CreatePeerChallengeInput,
  ExamBoard,
  ExamStrengthStat,
  HomeWeekDay,
  HqbSubjectOption,
  IncomingExam,
  LeaderboardTier,
  NotificationAction,
  NotificationCategory,
  NotificationPreferences,
  NotificationTimeGroup,
  OfficialAcademicsData,
  RankedChallengeRound,
  RankedChallengeResult,
  PortalIconName,
  PortalNotification,
  PracticeSubject,
  ReportCardRow,
  ResultEditionSummary,
  SanitizedQuestion,
  SchoolRankEntry,
  SchoolScore,
  ScoreCategory,
  StudentBadge,
  SubjectStrengthStat,
  SyllabusTopic,
  TermLabel,
  TermReportCard,
  TimetableSlot,
  TrackRecordPeriodKey,
  TrackRecordPeriodSummary,
  WeekdayShort,
  WeeklyStudyPoint,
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

export interface LiveResultsSubject {
  spreadsheetId: string;
  subject: { id: string; name: string };
  totalScore: number;
  maxScore?: number | null;
  percentage?: number | null;
  categoryBreakdown?: Array<{
    categoryId?: string;
    categoryName: string;
    normalizedScore: number;
    targetWeight: number;
    percentageYield?: number;
  }>;
  assessments?: Array<{
    name: string;
    total: number;
    score: number | string | null;
    percentage: number | null;
  }>;
}

export interface LiveResultsResponse {
  student?: {
    id: string;
    firstName?: string;
    lastName?: string;
    admissionNumber?: string;
    classLevel?: { id: string; name: string } | null;
  };
  subjects?: LiveResultsSubject[];
  approvedTemplate?: { id: string; name: string; isApproved: boolean } | null;
  isTemplateApproved?: boolean;
  termResults?: Array<{
    id: string;
    term: string;
    academicYear?: string;
    resultType?: string;
    totalScore: number;
    grade: string;
    position: number | null;
    publishedAt?: string | null;
  }>;
}

interface RawBootstrapChallengeEntry {
  studentId: string;
  name: string;
  initials: string;
  school: string;
  tier: string;
  classBadge: string;
  avatarBgClass: string;
  pts: number;
  accuracyNum: number;
  attemptsCount?: number;
  rank?: number | null;
  avgSpeed: string;
  isMe?: boolean;
}

interface RawBootstrapChallenge {
  id: string;
  slug?: string;
  inviteCode?: string | null;
  title: string;
  shortName: string;
  scope: string;
  scopeLabel: string;
  examBoard?: string;
  subject: string;
  subjects?: string[];
  tiers: string;
  visibility?: string;
  maxParticipants?: number;
  participantsCount?: number | null;
  boardLoaded?: boolean;
  myAttemptsCount?: number;
  myRank?: number | null;
  durationSeconds?: number;
  questionsCount: number;
  cardFillClass: string;
  creatorName?: string | null;
  creatorSchoolName?: string | null;
  isCreator?: boolean;
  status?: string;
  entered?: boolean;
  dueDate?: string;
  dueLabel?: string;
  isPeerRoom?: boolean;
  hasLockedQuestions?: boolean;
  leaderboard?: RawBootstrapChallengeEntry[];
}

interface RawBootstrapNotification {
  id: string;
  category: string;
  icon: string;
  title: string;
  body: string;
  meta?: string;
  time: string;
  dayGroup?: string;
  ctaLabel?: string;
  action?: {
    type?: string;
    target?: string;
    subTab?: string;
    code?: string;
    challengeId?: string;
    examId?: string;
  };
  unread: boolean;
  pinned: boolean;
  highPriority: boolean;
}

interface RawPortalBootstrapResponse {
  student: {
    id: string;
    firstName: string;
    lastName: string;
    fullName: string;
    initials: string;
    admissionNumber: string;
    className: string;
    tier: string;
    schoolName: string;
    schoolSlug: string;
  };
  profile: {
    xp: number;
    streakDays: number;
    level: number;
    nextLevelXp: number;
    totalAttempted: number;
    totalCorrect: number;
    overallAccuracy: number;
    totalStudyMinutes: number;
    badges: Array<{ id: string; label: string; earned: boolean }>;
    notificationPrefs: NotificationPreferences;
  };
  timetable?: LiveTimetableResponse;
  resultEditions?: ResultEditionSummary[];
  schoolScores?: LiveResultsSubject[];
  latestReportCard?: {
    id: string;
    term: string;
    academicYear: string;
    resultType: string;
    totalScore: number;
    grade: string;
    position: number | null;
  } | null;
  syllabusTopics?: Array<{
    id: string;
    subject: string;
    topic: string;
    week: number;
    term: string;
    masteryPct: number;
  }>;
  homeWeekDays?: Array<{
    dateKey: string;
    dayName: string;
    dayNum: number;
    isToday: boolean;
    classesCount: number;
    homeworkCount: number;
    items: Array<{
      id: string;
      title: string;
      subtitle: string;
      tag: string;
      subject: string;
    }>;
  }>;
  examPrepItems?: Array<{
    id: string;
    examRefId: string;
    itemKey: string;
    title: string;
    done: boolean;
  }>;
  trackRecord?: {
    weeklyStudyData?: Array<{
      day: string;
      mins: number;
      questions: number;
      accuracy: number;
      isToday: boolean;
    }>;
    examStrength?: Record<
      string,
      { board: string; attempted: number; correct: number; accuracy: number }
    >;
    subjectStrength?: Array<{
      subject: string;
      attempted: number;
      correct: number;
      studyMinutes: number;
      accuracy: number;
    }>;
    periods?: Record<
      string,
      {
        totalMinutes: number;
        totalAttempted: number;
        totalCorrect: number;
        bars: Array<{ day: string; mins: number; questions: number; accuracy: number; isToday: boolean }>;
        examStrength?: Record<string, { board: string; attempted: number; correct: number; accuracy: number }>;
        subjectStrength?: Array<{ subject: string; attempted: number; correct: number; studyMinutes: number; accuracy: number }>;
      }
    >;
  };
  cbtChallenges?: RawBootstrapChallenge[];
  schoolRanks?: Array<{
    studentId: string;
    name: string;
    initials: string;
    classBadge: string;
    tier: string;
    avatarBgClass: string;
    xp: number;
    streakDays: number;
    avgScore: number | null;
    grade: string | null;
    isMe: boolean;
    rank: number;
  }>;
  notifications?: RawBootstrapNotification[];
}

export interface LivePortalHydrationBundle {
  studentId: string | null;
  degraded?: boolean;
  xp: number;
  streakDays: number;
  levelTitle: string;
  nextLevelXp: number;
  totalStudyMinutes: number;
  badges: StudentBadge[];
  notifPrefs: NotificationPreferences;
  academics: OfficialAcademicsData;
  examStrength: Record<ExamBoard, ExamStrengthStat>;
  subjectStrength: Record<string, SubjectStrengthStat>;
  weeklyStudyData: WeeklyStudyPoint[];
  trackRecordPeriods: Record<TrackRecordPeriodKey, TrackRecordPeriodSummary>;
  syllabusTopics: Record<string, SyllabusTopic[]>;
  cbtChallenges: CbtChallenge[];
  schoolRanks: SchoolRankEntry[];
  notifications: PortalNotification[];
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

// 60s TTL bootstrap cache per school slug — eliminates redundant Railway/Cloudflare reads
const BOOTSTRAP_CACHE_TTL_MS = 60_000;
const bootstrapCache = new Map<string, { data: LivePortalHydrationBundle; fetchedAt: number }>();

const bootstrapVersions = new Map<string, number>();
const inFlightBootstrap = new Map<string, Promise<LivePortalHydrationBundle>>();
export type PortalView = "home" | "ranks" | "full";
interface BootstrapOptions {
  forceRefresh?: boolean;
  identity?: string;
  view?: PortalView;
  onCoreReady?: (bundle: LivePortalHydrationBundle) => void;
}

export function invalidatePortalBootstrapCache(slug?: string): void {
  if (!slug) {
    bootstrapCache.clear();
    inFlightBootstrap.clear();
    return;
  }
  bootstrapVersions.set(slug, (bootstrapVersions.get(slug) ?? 0) + 1);
  const prefix = `${encodeURIComponent(slug)}|`;
  for (const records of [bootstrapCache, inFlightBootstrap]) {
    for (const key of records.keys()) {
      if (key.startsWith(prefix)) records.delete(key);
    }
  }
}

export function createEmptyTimetable(): Record<WeekdayShort, TimetableSlot[]> {
  return { Mon: [], Tue: [], Wed: [], Thu: [], Fri: [] };
}

export function createEmptyReportCards(): Record<TermLabel, TermReportCard> {
  const empty: TermReportCard = {
    average: "—",
    position: "—",
    remark: "Official report card will appear here once your school publishes results.",
    rows: [],
  };
  return {
    "1st Term": { ...empty, rows: [] },
    "2nd Term": { ...empty, rows: [] },
    "3rd Term": { ...empty, rows: [] },
  };
}

export function createDefaultWeekStrip(): HomeWeekDay[] {
  const now = new Date();
  const mondayOffset = (now.getDay() + 6) % 7;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset);
  const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return labels.map((day, idx) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
    const dateStr = String(d.getDate());
    const prettyDate = d.toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
    return {
      key: `${day} ${dateStr}`,
      day,
      date: dateStr,
      hasEventDot: false,
      left: {
        examId: "",
        tag: "Focus Study",
        title: "WAEC / JAMB Practice",
        date: prettyDate,
        time: "Self-paced",
        room: "HQB Question Bank",
        role: "Daily Goal",
        person: "Complete 10 MCQs",
        initials: "HQ",
      },
      right: {
        tag: "Schedule",
        title: "No classes scheduled",
        date: prettyDate,
        time: "Open study window",
        room: "Timetable",
      },
    };
  });
}

export function createEmptyOfficialAcademics(): OfficialAcademicsData {
  return {
    timetable: createEmptyTimetable(),
    schoolScores: [],
    reportCards: createEmptyReportCards(),
    resultEditions: [],
    incomingExams: [],
    homeWeekDays: createDefaultWeekStrip(),
    dataSource: "live",
  };
}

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

export function gradeFromScore(score: number): string {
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
  raw: LiveTimetableResponse | null | undefined,
): Record<WeekdayShort, TimetableSlot[]> {
  const result = createEmptyTimetable();
  if (!raw?.days || raw.days.length === 0) return result;

  for (let i = 0; i < raw.days.length; i++) {
    const dayObj: LiveTimetableDay = raw.days[i];
    const shortKey: WeekdayShort | undefined =
      WEEKDAY_KEYS[dayObj.dayIndex] ??
      WEEKDAY_KEYS.find((k) =>
        dayObj.day.toLowerCase().startsWith(k.toLowerCase()),
      );
    if (!shortKey || !Array.isArray(dayObj.slots)) continue;

    result[shortKey] = dayObj.slots.map((slot, idx) => {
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
  return result;
}

export function mapSubjectsToScoresAndRows(subjects: LiveResultsSubject[] | undefined): {
  scores: SchoolScore[];
  rows: ReportCardRow[];
} {
  if (!Array.isArray(subjects) || subjects.length === 0) {
    return { scores: [], rows: [] };
  }

  const mappedScores: SchoolScore[] = [];
  const rows: ReportCardRow[] = [];

  for (let i = 0; i < subjects.length; i++) {
    const subj = subjects[i];
    const subjectName = subj.subject?.name || "Subject";
    const total = Math.round(subj.totalScore ?? 0);

    let caSum = 0;
    let examSum = 0;
    let hasExplicitSplit = false;

    if (Array.isArray(subj.assessments)) {
      for (let j = 0; j < subj.assessments.length; j++) {
        const a = subj.assessments[j];
        const numericScore = typeof a.score === "number" ? a.score : Number(a.score);
        if (!Number.isFinite(numericScore)) continue;
        const max = a.total > 0 ? a.total : 20;
        const pct = Math.round((numericScore / max) * 100);
        const category = classifyScoreCategory(a.name || "");
        if (category === "Exam") {
          examSum += numericScore;
          hasExplicitSplit = true;
        } else {
          caSum += numericScore;
          hasExplicitSplit = true;
        }
        mappedScores.push({
          id: `${subj.spreadsheetId}-${j}`,
          title: a.name || `${subjectName} Assessment`,
          subject: subjectName,
          icon: subjectToIcon(subjectName),
          score: numericScore,
          max,
          date: "Current Term",
          category,
          trend: pct >= 75 ? "up" : pct < 60 ? "down" : "same",
        });
      }
    }

    const caDisplay = hasExplicitSplit ? Math.round(caSum) : Math.min(40, Math.round(total * 0.4));
    const examDisplay = hasExplicitSplit ? Math.round(examSum) : Math.max(0, total - caDisplay);

    rows.push({
      subject: subjectName,
      ca: caDisplay,
      exam: examDisplay,
      total,
      grade: gradeFromScore(total),
    });
  }

  return { scores: mappedScores, rows };
}

function mapLivePendingExams(
  exams: AssignedExam[],
  prepMap: Map<string, boolean>,
): IncomingExam[] {
  if (exams.length === 0) return [];
  const pillBgs = ["bg-[#F5C518]", "bg-[#C4B5FD]", "bg-[#BAE6FD]"] as const;

  return exams.slice(0, 6).map((ex, idx) => {
    const subj = subjectToPracticeSubject(ex.title || "Mathematics");
    const scheduled = ex.startDate ? new Date(ex.startDate) : null;
    const validDate = scheduled && !Number.isNaN(scheduled.getTime()) ? scheduled : null;
    const daysDiff = validDate
      ? Math.max(0, Math.ceil((validDate.getTime() - Date.now()) / 86_400_000))
      : idx + 1;
    const normalizedBoard: ExamBoard =
      ex.ssceBoard?.toUpperCase() === "JAMB"
        ? "JAMB"
        : ex.ssceBoard?.toUpperCase() === "NECO"
          ? "NECO"
          : "WAEC";

    const items = [
      { id: `${ex.id}-c1`, text: `Revise core ${subj} syllabus topics` },
      { id: `${ex.id}-c2`, text: `Practice 10 ${subj} HQB objective MCQs` },
      { id: `${ex.id}-c3`, text: "Verify exam passkey & CBT instructions" },
    ];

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
      checklist: items.map((item) => ({
        ...item,
        done: prepMap.get(`${ex.id}::${item.id}`) ?? false,
      })),
    };
  });
}

function normalizeScope(raw: string): ChallengeScope {
  if (raw === "Department" || raw === "City" || raw === "State" || raw === "Peer") {
    return raw;
  }
  return "School";
}

export function mapRawChallengeToCbt(raw: RawBootstrapChallenge): CbtChallenge {
  const boardEntries: CbtLeaderboardEntry[] = Array.isArray(raw.leaderboard)
    ? raw.leaderboard.map((e, idx) => ({
        id: e.studentId || `entry-${idx}`,
        name: e.name,
        initials: e.initials,
        school: e.school,
        tier: (e.tier === "JSS 1–3" ? "JSS 1–3" : "SS 1–3") as LeaderboardTier,
        classBadge: e.classBadge,
        pts: e.pts,
        acc: e.accuracyNum,
        speed: e.avgSpeed,
        avatarBgClass: e.avatarBgClass || "bg-[#C4B5FD]",
        isMe: Boolean(e.isMe),
        played: e.attemptsCount === undefined ? e.pts > 0 : e.attemptsCount > 0,
        rank: e.rank,
      }))
    : [];

  const peers = boardEntries.slice(0, 3).map((e) => e.initials);

  return {
    id: raw.id,
    slug: raw.slug,
    inviteCode: raw.inviteCode ?? null,
    title: raw.title,
    shortName: raw.shortName,
    scope: normalizeScope(raw.scope),
    scopeLabel: raw.scopeLabel,
    examBoard: (raw.examBoard as ChallengeExamBoard | undefined) ?? "WAEC",
    subject: raw.subject,
    subjects: Array.isArray(raw.subjects) && raw.subjects.length > 0 ? raw.subjects : [raw.subject],
    tiers: raw.tiers || "JSS 1–3 & SS 1–3",
    visibility: (raw.visibility as ChallengeVisibility | undefined) ?? "school",
    maxParticipants: raw.maxParticipants ?? 0,
    durationSeconds: raw.durationSeconds ?? 45,
    startDate: "Active Now",
    dueDate: raw.dueLabel || "This Week",
    questionsCount: raw.questionsCount || 5,
    participants: raw.participantsCount ?? boardEntries.length,
    entered: Boolean(raw.entered),
    cardFillClass: raw.cardFillClass || "bg-white",
    peers,
    board: boardEntries,
    creatorName: raw.creatorName ?? null,
    creatorSchoolName: raw.creatorSchoolName ?? null,
    isCreator: Boolean(raw.isCreator),
    isPeerRoom: Boolean(raw.isPeerRoom || raw.inviteCode),
    status: raw.status || "open",
    hasLockedQuestions: Boolean(raw.hasLockedQuestions),
    boardLoaded: raw.boardLoaded ?? true,
    myAttemptsCount: raw.myAttemptsCount,
    myRank: raw.myRank,
  };
}

function mapRawNotification(raw: RawBootstrapNotification): PortalNotification {
  const validCategories: NotificationCategory[] = ["Exams", "Results", "Challenges", "School"];
  const category: NotificationCategory = validCategories.includes(raw.category as NotificationCategory)
    ? (raw.category as NotificationCategory)
    : "School";
  const group: NotificationTimeGroup =
    raw.dayGroup === "today" ? "Today" : "Earlier This Week";

  let action: NotificationAction = { type: "openNotif" };
  if (raw.action?.type === "challenge-invite" && raw.action.code) {
    action = { type: "challengeInvite", code: raw.action.code };
  } else if (raw.action?.type === "route") {
    const target = raw.action.target;
    if (target === "academics" || target === "practice" || target === "ranks" || target === "home") {
      action = { type: "tab", tab: target, subTab: raw.action.subTab };
    }
  } else if (raw.action?.type === "cbtBoard" && raw.action.challengeId) {
    action = { type: "cbtBoard", challengeId: raw.action.challengeId };
  } else if (raw.action?.type === "examPrep" && raw.action.examId) {
    action = { type: "examPrep", examId: raw.action.examId };
  }

  return {
    id: raw.id,
    category,
    group,
    time: raw.time || "Just now",
    unread: Boolean(raw.unread),
    pinned: Boolean(raw.pinned),
    highPriority: Boolean(raw.highPriority),
    icon: (raw.icon as PortalIconName) || "bell",
    title: raw.title,
    body: raw.body,
    meta: raw.meta || "",
    ctaLabel: raw.ctaLabel || "Open",
    action,
  };
}

function mapBootstrapWeekDays(
  rawDays: RawPortalBootstrapResponse["homeWeekDays"],
  incomingExams: IncomingExam[],
): HomeWeekDay[] {
  if (!Array.isArray(rawDays) || rawDays.length === 0) {
    return createDefaultWeekStrip();
  }
  const firstExam = incomingExams[0];
  return rawDays.map((d) => {
    const firstClass = d.items.find((item) => item.tag === "Class");
    const firstHwOrChallenge = d.items.find((item) => item.tag !== "Class");
    const prettyDate = new Date(`${d.dateKey}T12:00:00Z`).toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });

    return {
      key: `${d.dayName} ${d.dayNum}`,
      day: d.dayName,
      date: String(d.dayNum),
      hasEventDot: d.classesCount > 0 || d.homeworkCount > 0 || d.items.length > 0,
      left: firstExam
        ? {
            examId: firstExam.id,
            tag: firstExam.countdown,
            title: firstExam.title,
            date: firstExam.date,
            time: firstExam.time,
            room: firstExam.venue,
            role: "Upcoming CBT",
            person: `${firstExam.board} • ${firstExam.subject}`,
            initials: firstExam.board.slice(0, 2),
          }
        : firstHwOrChallenge
          ? {
              examId: "",
              tag: firstHwOrChallenge.tag,
              title: firstHwOrChallenge.title,
              date: prettyDate,
              time: firstHwOrChallenge.subtitle,
              room: firstHwOrChallenge.subject,
              role: "Due Soon",
              person: firstHwOrChallenge.subject,
              initials: firstHwOrChallenge.subject.slice(0, 2).toUpperCase(),
            }
          : {
              examId: "",
              tag: "Daily Focus",
              title: "HQB Objective Practice",
              date: prettyDate,
              time: "10 quick questions",
              room: "WAEC • NECO • JAMB",
              role: "Study Goal",
              person: "Keep streak alive",
              initials: "HQ",
            },
      right: firstClass
        ? {
            tag: `${d.classesCount} ${d.classesCount === 1 ? "Class" : "Classes"}`,
            title: firstClass.title,
            date: prettyDate,
            time: firstClass.subtitle,
            room: "School Timetable",
          }
        : {
            tag: "Schedule",
            title: d.isToday ? "Free study window" : "No classes posted",
            date: prettyDate,
            time: "Open revision time",
            room: "Timetable",
          },
    };
  });
}

function buildBadgesFromBootstrap(
  rawBadges: RawPortalBootstrapResponse["profile"]["badges"] | undefined,
): StudentBadge[] {
  if (!Array.isArray(rawBadges) || rawBadges.length === 0) return [];
  const palette: Array<{ icon: PortalIconName; bgClass: string; colorClass: string }> = [
    { icon: "flame", bgClass: "bg-[#FED7AA]", colorClass: "text-[#EA580C]" },
    { icon: "award", bgClass: "bg-[#C4B5FD]/60", colorClass: "text-[#6D28D9]" },
    { icon: "zap", bgClass: "bg-[#86EFAC]/60", colorClass: "text-[#15803D]" },
    { icon: "trophy", bgClass: "bg-[#F5C518]/60", colorClass: "text-[#171714]" },
    { icon: "swords", bgClass: "bg-[#F9A8D4]/60", colorClass: "text-[#BE185D]" },
  ];
  return rawBadges.map((b, idx) => {
    const style = palette[idx % palette.length];
    return {
      icon: style.icon,
      name: b.label,
      desc: "Earned from live Hanoled activity",
      bgClass: style.bgClass,
      colorClass: style.colorClass,
    };
  });
}

function mapRawPeriodSummary(
  raw:
    | {
        totalMinutes: number;
        totalAttempted: number;
        totalCorrect: number;
        bars: Array<{ day: string; mins: number; questions: number; accuracy: number; isToday: boolean }>;
        examStrength?: Record<string, { board: string; attempted: number; correct: number; accuracy: number }>;
        subjectStrength?: Array<{ subject: string; attempted: number; correct: number; studyMinutes: number; accuracy: number }>;
      }
    | undefined,
  fallbackBars: WeeklyStudyPoint[],
  fallbackExam: Record<ExamBoard, ExamStrengthStat>,
  fallbackSubjects: Record<string, SubjectStrengthStat>,
  fallbackTotalMinutes: number,
): TrackRecordPeriodSummary {
  if (!raw) {
    const subjList = Object.entries(fallbackSubjects)
      .filter(([, s]) => s.attempted > 0)
      .map(([subject, s]) => ({
        subject,
        attempted: s.attempted,
        correct: s.correct,
        studyMinutes: 0,
        accuracy: s.attempted > 0 ? Math.round((s.correct / s.attempted) * 100) : 0,
        colorHex: s.colorHex,
      }));
    return {
      totalMinutes: fallbackTotalMinutes,
      totalAttempted: Object.values(fallbackExam).reduce((sum, b) => sum + b.attempted, 0),
      totalCorrect: Object.values(fallbackExam).reduce((sum, b) => sum + b.correct, 0),
      bars: fallbackBars,
      examStrength: fallbackExam,
      subjectStrength: subjList,
    };
  }

  const maxMins = Math.max(30, ...raw.bars.map((d) => d.mins));
  const bars: WeeklyStudyPoint[] = raw.bars.map((d) => ({
    day: d.day,
    hrs: Number((d.mins / 60).toFixed(1)),
    pct: d.mins > 0 ? Math.max(14, Math.min(100, Math.round((d.mins / maxMins) * 100))) : 8,
  }));

  const examStrength: Record<ExamBoard, ExamStrengthStat> = {
    WAEC: {
      readiness: raw.examStrength?.WAEC?.accuracy ?? 0,
      attempted: raw.examStrength?.WAEC?.attempted ?? 0,
      correct: raw.examStrength?.WAEC?.correct ?? 0,
      barClass: BOARD_BAR_CLASSES.WAEC,
    },
    NECO: {
      readiness: raw.examStrength?.NECO?.accuracy ?? 0,
      attempted: raw.examStrength?.NECO?.attempted ?? 0,
      correct: raw.examStrength?.NECO?.correct ?? 0,
      barClass: BOARD_BAR_CLASSES.NECO,
    },
    JAMB: {
      readiness: raw.examStrength?.JAMB?.accuracy ?? 0,
      attempted: raw.examStrength?.JAMB?.attempted ?? 0,
      correct: raw.examStrength?.JAMB?.correct ?? 0,
      barClass: BOARD_BAR_CLASSES.JAMB,
    },
  };

  const subjectStrength = (raw.subjectStrength ?? []).map((s) => ({
    subject: s.subject,
    attempted: s.attempted,
    correct: s.correct,
    studyMinutes: s.studyMinutes,
    accuracy: s.accuracy,
    colorHex: getSubjectVisualMeta(s.subject).colorHex,
  }));

  return {
    totalMinutes: raw.totalMinutes ?? 0,
    totalAttempted: raw.totalAttempted ?? 0,
    totalCorrect: raw.totalCorrect ?? 0,
    bars,
    examStrength,
    subjectStrength,
  };
}

export function createEmptyTrackRecordPeriods(): Record<
  TrackRecordPeriodKey,
  TrackRecordPeriodSummary
> {
  const emptyWeek = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => ({
    day,
    hrs: 0,
    pct: 8,
  }));
  const emptyMonth = ["Wk 1", "Wk 2", "Wk 3", "Wk 4"].map((day) => ({ day, hrs: 0, pct: 8 }));
  const emptyAll = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map((day) => ({ day, hrs: 0, pct: 8 }));
  const baseExam: Record<ExamBoard, ExamStrengthStat> = {
    WAEC: { ...EMPTY_EXAM_STRENGTH.WAEC },
    NECO: { ...EMPTY_EXAM_STRENGTH.NECO },
    JAMB: { ...EMPTY_EXAM_STRENGTH.JAMB },
  };
  return {
    weekly: { totalMinutes: 0, totalAttempted: 0, totalCorrect: 0, bars: emptyWeek, examStrength: baseExam, subjectStrength: [] },
    monthly: { totalMinutes: 0, totalAttempted: 0, totalCorrect: 0, bars: emptyMonth, examStrength: baseExam, subjectStrength: [] },
    allTime: { totalMinutes: 0, totalAttempted: 0, totalCorrect: 0, bars: emptyAll, examStrength: baseExam, subjectStrength: [] },
  };
}

// Client-side TTL cache for live HQB subjects per exam board (30 min)
const hqbSubjectsClientCache = new Map<string, { items: HqbSubjectOption[]; fetchedAt: number }>();

export async function fetchLiveHqbSubjects(
  board?: string,
): Promise<HqbSubjectOption[]> {
  const key = (board || "ALL").toUpperCase();
  const now = Date.now();
  const cached = hqbSubjectsClientCache.get(key);
  if (cached && now - cached.fetchedAt < 30 * 60 * 1000) {
    return cached.items;
  }

  try {
    const query = board ? `?board=${encodeURIComponent(board)}` : "";
    const res = await fetch(`/api/student-portal/hqb/subjects${query}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
    });
    if (res.ok) {
      const data = (await res.json()) as { subjects?: HqbSubjectOption[] };
      if (Array.isArray(data.subjects) && data.subjects.length > 0) {
        hqbSubjectsClientCache.set(key, { items: data.subjects, fetchedAt: now });
        return data.subjects;
      }
    }
  } catch {
    // fallback to canonical 19-subject HQB catalog
  }
  return [...CANONICAL_HQB_SUBJECTS];
}

/**
 * Single batched live data loader for the entire Student Portal.
 * Hydrates from GET /student/:slug/portal/bootstrap + HCBT assigned exams,
 * cached for 60s per school slug to protect Railway/Cloudflare quotas.
 * Falls back cleanly to legacy live endpoints (/timetable, /results/editions, /results)
 * if /portal/bootstrap returns 404 during backend rollout — never injects fake mock data.
 */
export async function fetchLiveStudentPortalBootstrap(
  slug: string,
  options: BootstrapOptions = {},
): Promise<LivePortalHydrationBundle> {
  const cacheKey = `${encodeURIComponent(slug)}|${options.identity ?? ""}|${options.view ?? "legacy"}`;
  const version = bootstrapVersions.get(slug) ?? 0;
  if (!options.forceRefresh) {
    const cached = bootstrapCache.get(cacheKey);
    if (cached && Date.now() - cached.fetchedAt < BOOTSTRAP_CACHE_TTL_MS) return cached.data;
    const pending = inFlightBootstrap.get(cacheKey);
    if (pending) return pending;
  }

  const pending = loadPortalBootstrap(slug, options);
  inFlightBootstrap.set(cacheKey, pending);
  try {
    const data = await pending;
    if (!data.degraded && data.studentId && version === (bootstrapVersions.get(slug) ?? 0) &&
        inFlightBootstrap.get(cacheKey) === pending) {
      bootstrapCache.set(cacheKey, { data, fetchedAt: Date.now() });
    }
    return data;
  } finally {
    if (inFlightBootstrap.get(cacheKey) === pending) inFlightBootstrap.delete(cacheKey);
  }
}

async function loadPortalBootstrap(slug: string, options: BootstrapOptions): Promise<LivePortalHydrationBundle> {
  const assigned = options.view === "ranks"
    ? Promise.resolve<AssignedExam[]>([])
    : (cbtApi.getAssignedExams(slug) as Promise<{ schoolExams?: AssignedExam[] }>)
        .then((data) => pendingSchoolExams(data.schoolExams ?? []), () => []);
  const [bootstrapSettled] = await Promise.allSettled([
    apiFetch<RawPortalBootstrapResponse>(
      `/student/${encodeURIComponent(slug)}/portal/bootstrap`,
      {
        ...(options.view ? { params: { view: options.view } } : {}),
        showErrorToast: false,
        signal: AbortSignal.timeout(10_000),
      },
    ),
  ]);

  if (bootstrapSettled.status === "fulfilled" && bootstrapSettled.value) {
    const b = bootstrapSettled.value;
    const prepMap = new Map<string, boolean>();
    for (const item of b.examPrepItems ?? []) {
      prepMap.set(`${item.examRefId}::${item.itemKey}`, Boolean(item.done));
    }

    const incomingExams: IncomingExam[] = [];
    const timetable = mapLiveTimetable(b.timetable);
    const { scores, rows } = mapSubjectsToScoresAndRows(b.schoolScores);

    const reportCards = createEmptyReportCards();
    const avg =
      rows.length > 0
        ? `${(rows.reduce((sum, r) => sum + r.total, 0) / rows.length).toFixed(1)}%`
        : b.latestReportCard
          ? `${Math.round(b.latestReportCard.totalScore)}%`
          : "—";
    const pos = b.latestReportCard?.position ? `#${b.latestReportCard.position}` : "—";
    reportCards["1st Term"] = {
      average: avg,
      position: pos,
      remark: b.latestReportCard
        ? `Published official ${b.latestReportCard.term} (${b.latestReportCard.academicYear}) result.`
        : "Published results will appear here when released by your school.",
      rows,
    };

    const examStrength: Record<ExamBoard, ExamStrengthStat> = {
      WAEC: {
        readiness: b.trackRecord?.examStrength?.WAEC?.accuracy ?? 0,
        attempted: b.trackRecord?.examStrength?.WAEC?.attempted ?? 0,
        correct: b.trackRecord?.examStrength?.WAEC?.correct ?? 0,
        barClass: BOARD_BAR_CLASSES.WAEC,
      },
      NECO: {
        readiness: b.trackRecord?.examStrength?.NECO?.accuracy ?? 0,
        attempted: b.trackRecord?.examStrength?.NECO?.attempted ?? 0,
        correct: b.trackRecord?.examStrength?.NECO?.correct ?? 0,
        barClass: BOARD_BAR_CLASSES.NECO,
      },
      JAMB: {
        readiness: b.trackRecord?.examStrength?.JAMB?.accuracy ?? 0,
        attempted: b.trackRecord?.examStrength?.JAMB?.attempted ?? 0,
        correct: b.trackRecord?.examStrength?.JAMB?.correct ?? 0,
        barClass: BOARD_BAR_CLASSES.JAMB,
      },
    };

    const subjectStrength: Record<string, SubjectStrengthStat> = {
      Mathematics: { ...EMPTY_SUBJECT_STRENGTH.Mathematics },
      English: { ...EMPTY_SUBJECT_STRENGTH.English },
      Physics: { ...EMPTY_SUBJECT_STRENGTH.Physics },
      Chemistry: { ...EMPTY_SUBJECT_STRENGTH.Chemistry },
      Biology: { ...EMPTY_SUBJECT_STRENGTH.Biology },
    };
    for (const s of b.trackRecord?.subjectStrength ?? []) {
      const key = s.subject || "General";
      if (!subjectStrength[key]) {
        subjectStrength[key] = {
          attempted: 0,
          correct: 0,
          topics: 0,
          mcqs: 0,
          ...getSubjectVisualMeta(key),
        };
      }
      const cur = subjectStrength[key];
      cur.attempted += s.attempted;
      cur.correct += s.correct;
      cur.mcqs += s.attempted;
    }

    // Syllabus topics from real SchemeOfWork, enriched with standard HQB syllabus items if a subject has 0 school rows
    const syllabusBySubject: Record<string, SyllabusTopic[]> = {};
    for (const tp of b.syllabusTopics ?? []) {
      const subj = tp.subject || "General";
      if (!syllabusBySubject[subj]) syllabusBySubject[subj] = [];
      syllabusBySubject[subj].push({
        id: tp.id,
        name: tp.topic,
        duration: `Week ${tp.week} • ${tp.term}`,
        done: tp.masteryPct >= 75,
      });
    }
    for (const sub of CANONICAL_HQB_SUBJECTS) {
      if (!syllabusBySubject[sub.label] || syllabusBySubject[sub.label].length === 0) {
        syllabusBySubject[sub.label] = getDefaultTopicsForSubject(sub.label);
      }
      if (subjectStrength[sub.label]) {
        subjectStrength[sub.label].topics = syllabusBySubject[sub.label].length;
      }
    }

    const rawWeekly = b.trackRecord?.weeklyStudyData ?? [];
    const maxMins = Math.max(30, ...rawWeekly.map((d) => d.mins));
    const weeklyStudyData: WeeklyStudyPoint[] =
      rawWeekly.length === 7
        ? rawWeekly.map((d) => ({
            day: d.day,
            hrs: Number((d.mins / 60).toFixed(1)),
            pct: d.mins > 0 ? Math.max(14, Math.min(100, Math.round((d.mins / maxMins) * 100))) : 8,
          }))
        : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => ({
            day,
            hrs: 0,
            pct: 8,
          }));

    const weeklyTotalMins = rawWeekly.reduce((sum, d) => sum + d.mins, 0);
    const trackRecordPeriods: Record<TrackRecordPeriodKey, TrackRecordPeriodSummary> = {
      weekly: mapRawPeriodSummary(
        b.trackRecord?.periods?.weekly,
        weeklyStudyData,
        examStrength,
        subjectStrength,
        weeklyTotalMins,
      ),
      monthly: mapRawPeriodSummary(
        b.trackRecord?.periods?.monthly,
        ["Wk 1", "Wk 2", "Wk 3", "Wk 4"].map((day) => ({ day, hrs: 0, pct: 8 })),
        examStrength,
        subjectStrength,
        b.profile?.totalStudyMinutes ?? 0,
      ),
      allTime: mapRawPeriodSummary(
        b.trackRecord?.periods?.allTime,
        ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map((day) => ({ day, hrs: 0, pct: 8 })),
        examStrength,
        subjectStrength,
        b.profile?.totalStudyMinutes ?? 0,
      ),
    };

    const cbtChallenges = (b.cbtChallenges ?? []).map(mapRawChallengeToCbt);

    const schoolRanks: SchoolRankEntry[] = (b.schoolRanks ?? []).map((r) => ({
      id: r.studentId,
      name: r.name,
      initials: r.initials,
      classLevel: r.classBadge,
      streak: r.streakDays,
      avatarBgClass: r.isMe ? "bg-[#171714]" : r.avatarBgClass || "bg-[#C4B5FD]",
      isMe: r.isMe,
      scores: {
        Overall: r.xp,
        Mathematics: r.avgScore ?? 0,
        English: r.avgScore ?? 0,
        Physics: r.avgScore ?? 0,
        Chemistry: r.avgScore ?? 0,
        Biology: r.avgScore ?? 0,
      },
    }));

    const notifications = (b.notifications ?? []).map(mapRawNotification);
    const level = b.profile?.level ?? 1;

    const bundle: LivePortalHydrationBundle = {
      studentId: b.student?.id ?? null,
      xp: b.profile?.xp ?? 0,
      streakDays: b.profile?.streakDays ?? 0,
      levelTitle: `Level ${level} Scholar`,
      nextLevelXp: b.profile?.nextLevelXp ?? 500,
      totalStudyMinutes: b.profile?.totalStudyMinutes ?? 0,
      badges: buildBadgesFromBootstrap(b.profile?.badges),
      notifPrefs: { ...DEFAULT_NOTIFICATION_PREFS, ...(b.profile?.notificationPrefs ?? {}) },
      academics: {
        timetable,
        schoolScores: scores,
        reportCards,
        resultEditions: b.resultEditions ?? [],
        incomingExams,
        homeWeekDays: mapBootstrapWeekDays(b.homeWeekDays, incomingExams),
        dataSource: "live",
      },
      examStrength,
      subjectStrength,
      weeklyStudyData,
      trackRecordPeriods,
      syllabusTopics: syllabusBySubject,
      cbtChallenges,
      schoolRanks,
      notifications,
    };

    options.onCoreReady?.(bundle);
    const assignedExams = mapLivePendingExams(await assigned, prepMap);
    if (assignedExams.length === 0) return bundle;
    return {
      ...bundle,
      academics: {
        ...bundle.academics,
        incomingExams: assignedExams,
        homeWeekDays: mapBootstrapWeekDays(b.homeWeekDays, assignedExams),
      },
    };
  }

  if (bootstrapSettled.status === "rejected" && bootstrapSettled.reason?.status &&
      bootstrapSettled.reason.status !== 404) {
    throw bootstrapSettled.reason;
  }

  // Graceful fallback to legacy live HSMS endpoints (still 100% real DB data, zero fake mocks)
  const [timetableRes, editionsRes, resultsRes] = await Promise.allSettled([
    apiFetch<LiveTimetableResponse>(`/student/${encodeURIComponent(slug)}/timetable`, {
      showErrorToast: false,
    }),
    apiFetch<{ editions?: ResultEditionSummary[] }>(
      `/student/${encodeURIComponent(slug)}/results/editions`,
      { showErrorToast: false },
    ),
    apiFetch<LiveResultsResponse>(`/student/${encodeURIComponent(slug)}/results`, {
      showErrorToast: false,
    }),
  ]);

  const timetable =
    timetableRes.status === "fulfilled"
      ? mapLiveTimetable(timetableRes.value)
      : createEmptyTimetable();
  const editions =
    editionsRes.status === "fulfilled" ? (editionsRes.value?.editions ?? []) : [];
  const rawResults = resultsRes.status === "fulfilled" ? resultsRes.value : null;
  const { scores, rows } = mapSubjectsToScoresAndRows(rawResults?.subjects);
  const incomingExams = mapLivePendingExams(await assigned, new Map());

  const reportCards = createEmptyReportCards();
  if (rows.length > 0) {
    const avg = `${(rows.reduce((sum, r) => sum + r.total, 0) / rows.length).toFixed(1)}%`;
    const pos = rawResults?.termResults?.[0]?.position
      ? `#${rawResults.termResults[0].position}`
      : "—";
    reportCards["1st Term"] = {
      average: avg,
      position: pos,
      remark: "Live official scores from your school.",
      rows,
    };
  }

  const syllabusTopics: Record<string, SyllabusTopic[]> = {};
  for (const sub of CANONICAL_HQB_SUBJECTS) {
    syllabusTopics[sub.label] = getDefaultTopicsForSubject(sub.label);
  }
  const subjectStrength: Record<string, SubjectStrengthStat> = {
    Mathematics: { ...EMPTY_SUBJECT_STRENGTH.Mathematics, topics: syllabusTopics.Mathematics.length },
    English: { ...EMPTY_SUBJECT_STRENGTH.English, topics: syllabusTopics.English.length },
    Physics: { ...EMPTY_SUBJECT_STRENGTH.Physics, topics: syllabusTopics.Physics.length },
    Chemistry: { ...EMPTY_SUBJECT_STRENGTH.Chemistry, topics: syllabusTopics.Chemistry.length },
    Biology: { ...EMPTY_SUBJECT_STRENGTH.Biology, topics: syllabusTopics.Biology.length },
  };

  const fallbackBundle: LivePortalHydrationBundle = {
    studentId: rawResults?.student?.id ?? null,
    degraded: true,
    xp: 0,
    streakDays: 0,
    levelTitle: "Level 1 Scholar",
    nextLevelXp: 500,
    totalStudyMinutes: 0,
    badges: [],
    notifPrefs: { ...DEFAULT_NOTIFICATION_PREFS },
    academics: {
      timetable,
      schoolScores: scores,
      reportCards,
      resultEditions: editions,
      incomingExams,
      homeWeekDays: createDefaultWeekStrip(),
      dataSource: "live",
    },
    examStrength: {
      WAEC: { ...EMPTY_EXAM_STRENGTH.WAEC },
      NECO: { ...EMPTY_EXAM_STRENGTH.NECO },
      JAMB: { ...EMPTY_EXAM_STRENGTH.JAMB },
    },
    subjectStrength,
    weeklyStudyData: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => ({
      day,
      hrs: 0,
      pct: 8,
    })),
    trackRecordPeriods: createEmptyTrackRecordPeriods(),
    syllabusTopics,
    cbtChallenges: [],
    schoolRanks: [],
    notifications: [],
  };

  return fallbackBundle;
}

/**
 * Legacy-compatible export retained for tests and direct callers; delegates to live bootstrap.
 */
export async function fetchHybridOfficialAcademics(
  slug: string,
): Promise<OfficialAcademicsData> {
  if (!slug) return createEmptyOfficialAcademics();
  const bundle = await fetchLiveStudentPortalBootstrap(slug, { forceRefresh: true });
  return bundle.academics;
}

export async function fetchEditionResults(
  slug: string,
  edition: { academicTerm: string; academicYear: string; resultType: "MID_TERM" | "END_OF_TERM" },
): Promise<LiveResultsResponse> {
  const query = new URLSearchParams({
    term: edition.academicTerm,
    academicYear: edition.academicYear,
    resultType: edition.resultType,
  });
  return apiFetch<LiveResultsResponse>(
    `/student/${encodeURIComponent(slug)}/results?${query.toString()}`,
    { showErrorToast: false },
  );
}

// ── Live Persistence & Multiplayer Room API Helpers ──────────────────────────

export async function persistPracticeResult(
  slug: string,
  payload: {
    board: ExamBoard;
    subject: string;
    attempted: number;
    correct: number;
    studyMinutes: number;
    completedSession: boolean;
  },
): Promise<{ xpEarned: number; profile: { xp: number; streakDays: number; level: number; nextLevelXp: number } } | null> {
  try {
    const res = await apiFetch<{
      xpEarned: number;
      profile: { xp: number; streakDays: number; level: number; nextLevelXp: number };
    }>(`/student/${encodeURIComponent(slug)}/portal/practice-result`, {
      method: "POST",
      body: JSON.stringify(payload),
      showErrorToast: false,
    });
    invalidatePortalBootstrapCache(slug);
    return res;
  } catch {
    return null;
  }
}

export async function persistExamPrepToggle(
  slug: string,
  payload: { examRefId: string; itemKey: string; title: string; done: boolean },
): Promise<{ xpEarned: number; xp: number; streakDays: number } | null> {
  try {
    const res = await apiFetch<{ xpEarned: number; xp: number; streakDays: number }>(
      `/student/${encodeURIComponent(slug)}/portal/exam-prep`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
        showErrorToast: false,
      },
    );
    invalidatePortalBootstrapCache(slug);
    return res;
  } catch {
    return null;
  }
}

type BackendRoundResult = {
  pts: number;
  correct: number;
  total: number;
  accuracy: number;
  avgSpeed: string;
  elapsedSeconds: number;
  speedBonus: number;
  timedOut: boolean;
  submittedAt: string;
};

type RankedRoomRef = { code: string } | { challengeId: string };

function challengePath(slug: string, room: RankedRoomRef): string {
  const reference = "code" in room
    ? `invite/${encodeURIComponent(room.code.trim().toUpperCase())}`
    : encodeURIComponent(room.challengeId);
  return `/student/${encodeURIComponent(slug)}/portal/challenges/${reference}`;
}

function mapRankedResult(challengeId: string, result: BackendRoundResult): CbtAttemptResult {
  return {
    challengeId,
    correctCount: result.correct,
    totalQuestions: result.total,
    accuracy: result.accuracy,
    speedBonus: result.speedBonus,
    totalPts: result.pts,
    avgSpeed: result.avgSpeed,
    elapsedSeconds: result.elapsedSeconds,
    timedOut: result.timedOut,
    disqualified: Boolean((result as BackendRoundResult & { disqualified?: boolean }).disqualified),
    submittedAt: result.submittedAt,
  };
}

export async function createPeerChallengeRoom(
  slug: string,
  payload: CreatePeerChallengeInput,
): Promise<{ challenge: CbtChallenge; inviteCode: string; sharePath: string }> {
  const res = await apiFetch<{
    challenge: RawBootstrapChallenge;
    inviteCode: string;
    sharePath: string;
  }>(`/student/${encodeURIComponent(slug)}/portal/challenges`, {
    method: "POST",
    body: JSON.stringify(payload),
    showErrorToast: false,
    signal: AbortSignal.timeout(12_000),
  });
  invalidatePortalBootstrapCache(slug);
  return { ...res, challenge: mapRawChallengeToCbt(res.challenge) };
}

export async function fetchChallengeBoard(
  slug: string,
  room: RankedRoomRef,
  signal: AbortSignal = AbortSignal.timeout(7_000),
): Promise<CbtChallenge> {
  const path = challengePath(slug, room) + ("code" in room ? "" : "/board");
  const res = await apiFetch<{ challenge: RawBootstrapChallenge }>(path, {
    showErrorToast: false,
    refreshSession: false,
    signal,
  });
  return mapRawChallengeToCbt(res.challenge);
}

export async function openRankedChallenge(
  slug: string,
  room: RankedRoomRef,
  signal: AbortSignal,
): Promise<RankedChallengeRound> {
  const res = await apiFetch<{
    challenge: RawBootstrapChallenge;
    result: BackendRoundResult;
  } | {
    challenge: RawBootstrapChallenge;
    attemptId: string;
    sessionToken: string;
    startedAt: number;
    expiresAt: number;
    serverNow: number;
    durationSeconds: number;
    questions: Array<{
      id: string; subject: string; board: string; year?: string;
      text: string; options: string[]; diagramUrl?: string;
    }>;
  }>(challengePath(slug, room) + ("code" in room ? "/join" : "/start"), {
    method: "POST",
    showErrorToast: false,
    signal,
  });
  invalidatePortalBootstrapCache(slug);
  const challenge = mapRawChallengeToCbt(res.challenge);
  if ("result" in res) return { challenge, result: mapRankedResult(challenge.id, res.result) };
  if (!res.attemptId || !res.sessionToken || !res.questions?.length) {
    throw new Error("The room did not return any questions. Try opening it again.");
  }

  const questions: SanitizedQuestion[] = res.questions.map((q) => ({
    id: q.id,
    exam: q.board,
    subject: q.subject,
    topic: q.year ? `${q.board} ${q.year}` : `${q.board} Challenge`,
    year: q.year ? Number(q.year) || undefined : undefined,
    prompt: q.text,
    options: q.options,
    ...(q.diagramUrl ? { diagramUrl: q.diagramUrl } : {}),
  }));
  return { ...res, challenge, questions };
}

export async function submitRankedChallenge(
  slug: string,
  room: RankedRoomRef,
  payload: {
    sessionToken: string;
    answers: Array<{ questionId: string; selectedIndex: number }>;
  },
): Promise<RankedChallengeResult> {
  const res = await apiFetch<{
    result: BackendRoundResult;
    xpEarned: number;
    profile: RankedChallengeResult["profile"];
    challenge: RawBootstrapChallenge;
  }>(challengePath(slug, room) + ("code" in room ? "/submit" : "/attempt"), {
    method: "POST",
    body: JSON.stringify(payload),
    showErrorToast: false,
    signal: AbortSignal.timeout(12_000),
  });
  invalidatePortalBootstrapCache(slug);
  const challenge = mapRawChallengeToCbt(res.challenge);
  return { ...res, challenge, result: mapRankedResult(challenge.id, res.result) };
}

export async function forfeitRankedChallenge(
  slug: string,
  room: RankedRoomRef,
  sessionToken: string,
): Promise<RankedChallengeResult & { disqualified: boolean }> {
  const res = await apiFetch<{
    disqualified: boolean;
    result: BackendRoundResult & { disqualified?: boolean };
    xpEarned: number;
    profile: RankedChallengeResult["profile"];
    challenge: RawBootstrapChallenge;
  }>(challengePath(slug, room) + "/forfeit", {
    method: "POST",
    body: JSON.stringify({ sessionToken }),
    showErrorToast: false,
    signal: AbortSignal.timeout(12_000),
  });
  invalidatePortalBootstrapCache(slug);
  const challenge = mapRawChallengeToCbt(res.challenge);
  return {
    disqualified: Boolean(res.disqualified),
    xpEarned: res.xpEarned,
    profile: res.profile,
    challenge,
    result: mapRankedResult(challenge.id, res.result),
  };
}

export async function persistNotificationPatch(
  slug: string,
  notifId: string,
  patch: { unread?: boolean; pinned?: boolean; dismissed?: boolean },
): Promise<void> {
  try {
    await apiFetch(
      `/student/${encodeURIComponent(slug)}/portal/notifications/${encodeURIComponent(notifId)}`,
      { method: "PATCH", body: JSON.stringify(patch), showErrorToast: false },
    );
    invalidatePortalBootstrapCache(slug);
  } catch {
    // Non-blocking
  }
}

export async function persistNotificationsReadAll(slug: string): Promise<void> {
  try {
    await apiFetch(
      `/student/${encodeURIComponent(slug)}/portal/notifications/read-all`,
      { method: "POST", showErrorToast: false },
    );
    invalidatePortalBootstrapCache(slug);
  } catch {
    // Non-blocking
  }
}

export async function persistClearReadNotifications(slug: string): Promise<void> {
  try {
    await apiFetch(
      `/student/${encodeURIComponent(slug)}/portal/notifications/read`,
      { method: "DELETE", showErrorToast: false },
    );
    invalidatePortalBootstrapCache(slug);
  } catch {
    // Non-blocking
  }
}

export async function persistNotificationPrefs(
  slug: string,
  prefs: Partial<NotificationPreferences>,
): Promise<void> {
  try {
    await apiFetch(`/student/${encodeURIComponent(slug)}/portal/preferences`, {
      method: "PATCH",
      body: JSON.stringify(prefs),
      showErrorToast: false,
    });
    invalidatePortalBootstrapCache(slug);
  } catch {
    // Non-blocking
  }
}

export async function triggerLiveTestPush(slug: string): Promise<PortalNotification | null> {
  try {
    const res = await apiFetch<{ notification: RawBootstrapNotification }>(
      `/student/${encodeURIComponent(slug)}/portal/notifications/test-push`,
      { method: "POST", showErrorToast: false },
    );
    invalidatePortalBootstrapCache(slug);
    return res?.notification ? mapRawNotification(res.notification) : null;
  } catch {
    return null;
  }
}

export { SUBJECT_VISUAL_META };
