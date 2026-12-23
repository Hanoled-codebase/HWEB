export type PortalIconName =
  | "home"
  | "calendar-days"
  | "book-open-check"
  | "trophy"
  | "bell"
  | "bell-ring"
  | "bell-off"
  | "flame"
  | "award"
  | "zap"
  | "shield-check"
  | "swords"
  | "calendar-clock"
  | "timer"
  | "file-check-2"
  | "megaphone"
  | "calculator"
  | "atom"
  | "flask-conical"
  | "dna"
  | "book-open"
  | "target"
  | "file-text"
  | "calendar"
  | "clock"
  | "trending-up"
  | "trending-down"
  | "minus"
  | "share-2"
  | "list-checks"
  | "star"
  | "play"
  | "check-circle-2"
  | "circle"
  | "chevron-down"
  | "rocket"
  | "lightbulb"
  | "more-horizontal"
  | "users"
  | "cpu"
  | "crown"
  | "check-square"
  | "square"
  | "arrow-left"
  | "arrow-right"
  | "check-check"
  | "sliders-horizontal"
  | "pin"
  | "mail-open"
  | "mail"
  | "x"
  | "rotate-ccw"
  | "info"
  | "moon"
  | "library"
  | "receipt"
  | "clipboard-list"
  | "compass"
  | "graduation-cap"
  | "log-out";

export type PortalTabId = "home" | "academics" | "practice" | "ranks";
export type AcademicsSubTab = "timetable" | "scores" | "report";
export type PracticeSubTab = "syllabus" | "track";
export type RanksSubTab = "list" | "boards" | "school";

export type ExamBoard = "WAEC" | "NECO" | "JAMB";
export type PracticeSubject = string;

export interface HqbSubjectOption {
  slug: string;
  label: string;
}

export type TrackRecordPeriodKey = "weekly" | "monthly" | "allTime";

export interface TrackRecordPeriodSummary {
  totalMinutes: number;
  totalAttempted: number;
  totalCorrect: number;
  bars: WeeklyStudyPoint[];
  examStrength: Record<ExamBoard, ExamStrengthStat>;
  subjectStrength: Array<{
    subject: string;
    attempted: number;
    correct: number;
    studyMinutes: number;
    accuracy: number;
    colorHex: string;
  }>;
}

export type ChallengeScope = "School" | "Department" | "City" | "State" | "Peer";
export type ChallengeScopeFilter = "All" | ChallengeScope;
export type LeaderboardTier = "JSS 1–3" | "SS 1–3";
export type LeaderboardTierFilter = "All Levels" | LeaderboardTier;
export type ChallengeExamBoard = ExamBoard | "MIXED";
export type ChallengeVisibility = "invite_only" | "school" | "public";

export type NotificationCategory = "Exams" | "Results" | "Challenges" | "School";
export type NotificationFilterCategory = "All" | "Unread" | NotificationCategory;
export type NotificationTimeGroup = "Today" | "Yesterday" | "Earlier This Week";

/* ============================================================================
   1. STUDENT PROFILE & GAMIFICATION
   ============================================================================ */

export interface StudentBadge {
  icon: PortalIconName;
  name: string;
  desc: string;
  bgClass: string;
  colorClass: string;
}

export interface StudentProfile {
  id: string;
  name: string;
  firstName: string;
  initials: string;
  classLevel: string;
  classShort: string;
  school: string;
  city: string;
  state: string;
  studentId: string;
  streak: number;
  xp: number;
  nextLevelXp: number;
  levelTitle: string;
  badges: StudentBadge[];
}

/* ============================================================================
   2. OFFICIAL SCHOOL ACADEMICS (STRICTLY SEPARATE FROM CBT ARENA)
   ============================================================================ */

export interface HomePlanLeftCard {
  examId: string;
  tag: string;
  title: string;
  date: string;
  time: string;
  room: string;
  role: string;
  person: string;
  initials: string;
}

export interface HomePlanRightCard {
  tag: string;
  title: string;
  date: string;
  time: string;
  room: string;
}

export interface HomeWeekDay {
  key: string;
  day: string;
  date: string;
  hasEventDot: boolean;
  left: HomePlanLeftCard;
  right: HomePlanRightCard;
}

export interface ExamChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface IncomingExam {
  id: string;
  title: string;
  board: ExamBoard;
  subject: PracticeSubject;
  countdown: string;
  date: string;
  time: string;
  venue: string;
  pillBgClass: string;
  checklist: ExamChecklistItem[];
  isLiveAssigned?: boolean;
  startHref?: string;
}

export type WeekdayShort = "Mon" | "Tue" | "Wed" | "Thu" | "Fri";

export interface TimetableSlot {
  id: string;
  hour: string;
  subject: string;
  time: string;
  room: string;
  fillClass: string;
  badge: "LIVE NOW" | "UP NEXT" | null;
  peers: string[];
}

export type ScoreCategory = "CA 1" | "CA 2" | "Quiz" | "Exam";
export type ScoreFilter = "All" | ScoreCategory;

export interface SchoolScore {
  id: string;
  title: string;
  subject: string;
  icon: PortalIconName;
  score: number;
  max: number;
  date: string;
  category: ScoreCategory;
  trend: "up" | "down" | "same";
}

export type TermLabel = "1st Term" | "2nd Term" | "3rd Term";

export interface ReportCardRow {
  subject: string;
  ca: number;
  exam: number;
  total: number;
  grade: string;
}

export interface TermReportCard {
  average: string;
  position: string;
  remark: string;
  rows: ReportCardRow[];
}

export interface ResultEditionSummary {
  key: string;
  title: string;
  academicTerm: string;
  academicYear: string;
  resultType: "MID_TERM" | "END_OF_TERM";
  subjectCount: number;
  isPublished: boolean;
  totalScore: number | null;
  grade: string | null;
  position: number | null;
  updatedAt: string | null;
}

export interface OfficialAcademicsData {
  timetable: Record<WeekdayShort, TimetableSlot[]>;
  schoolScores: SchoolScore[];
  reportCards: Record<TermLabel, TermReportCard>;
  resultEditions: ResultEditionSummary[];
  incomingExams: IncomingExam[];
  homeWeekDays: HomeWeekDay[];
  dataSource: "live" | "hybrid" | "mock";
}

/* ============================================================================
   3. PRACTICE SYLLABUS, TRACK RECORD & HQB SANITIZED QUESTIONS
   ============================================================================ */

export interface SyllabusTopic {
  id: string;
  name: string;
  duration: string;
  done: boolean;
}

export interface WeeklyStudyPoint {
  day: string;
  hrs: number;
  pct: number;
}

export interface ExamStrengthStat {
  readiness: number;
  attempted: number;
  correct: number;
  barClass: string;
}

export interface SubjectStrengthStat {
  attempted: number;
  correct: number;
  topics: number;
  mcqs: number;
  icon: PortalIconName;
  colorHex: string;
}

/**
 * Zero-Trust DTO delivered to browser during active Practice / CBT Arena rounds.
 * NEVER includes correct answer index or explanation before server verification.
 */
export interface SanitizedQuestion {
  id: string;
  exam: string;
  subject: string;
  topic: string;
  year?: number;
  prompt: string;
  options: string[];
  diagramUrl?: string;
}

export interface PracticeVerifyResponse {
  questionId: string;
  correct: boolean;
  correctIndex: number;
  explanation: string;
}

/* ============================================================================
   4. CBT ARENA DATA (STRICTLY SEPARATE FROM OFFICIAL SCHOOL ACADEMICS)
   ============================================================================ */

export interface CbtLeaderboardEntry {
  id: string;
  name: string;
  initials: string;
  school: string;
  tier: LeaderboardTier;
  classBadge: string;
  pts: number;
  acc: number;
  speed: string;
  avatarBgClass: string;
  isMe?: boolean;
  played?: boolean;
  rank?: number | null;
}

export interface CbtChallenge {
  id: string;
  slug?: string;
  inviteCode?: string | null;
  title: string;
  shortName: string;
  scope: ChallengeScope;
  scopeLabel: string;
  examBoard?: ChallengeExamBoard;
  subject: PracticeSubject | "Humanities" | string;
  subjects?: string[];
  tiers: string;
  visibility?: ChallengeVisibility;
  maxParticipants?: number;
  durationSeconds?: number;
  startDate: string;
  dueDate: string;
  questionsCount: number;
  participants: number;
  entered: boolean;
  cardFillClass: string;
  peers: string[];
  board: CbtLeaderboardEntry[];
  creatorName?: string | null;
  creatorSchoolName?: string | null;
  isCreator?: boolean;
  isPeerRoom?: boolean;
  status?: string;
  hasLockedQuestions?: boolean;
  boardLoaded?: boolean;
  myAttemptsCount?: number;
  myRank?: number | null;
}

export interface CreatePeerChallengeInput {
  requestId?: string;
  title?: string;
  examBoard: ChallengeExamBoard;
  subjects: string[];
  maxParticipants: number;
  durationSeconds: 45 | 90 | 180;
  questionsCount: 5 | 10 | 15;
  visibility: "invite_only" | "school";
}

export type RankedChallengeRound = {
  challenge: CbtChallenge;
} & ({
  attemptId: string;
  sessionToken: string;
  startedAt: number;
  expiresAt: number;
  serverNow: number;
  durationSeconds: number;
  questions: SanitizedQuestion[];
} | {
  result: CbtAttemptResult;
});

export interface RankedChallengeResult {
  result: CbtAttemptResult;
  xpEarned: number;
  profile: { xp: number; streakDays: number; level: number; nextLevelXp: number };
  challenge: CbtChallenge;
}

export interface CbtAttemptResult {
  challengeId: string;
  correctCount: number;
  totalQuestions: number;
  accuracy: number;
  speedBonus: number;
  totalPts: number;
  avgSpeed: string;
  elapsedSeconds: number;
  timedOut: boolean;
  disqualified?: boolean;
  submittedAt: string;
}

export interface CbtArenaData {
  cbtChallenges: CbtChallenge[];
  cbtAttempts: CbtAttemptResult[];
}

/* ============================================================================
   5. OFFICIAL SCHOOL RANKS
   ============================================================================ */

export type SchoolRankSubject =
  | "Overall"
  | "Mathematics"
  | "English"
  | "Physics"
  | "Chemistry"
  | "Biology";

export interface SchoolRankEntry {
  id: string;
  name: string;
  initials: string;
  classLevel: string;
  streak: number;
  avatarBgClass: string;
  isMe?: boolean;
  scores: Record<SchoolRankSubject, number>;
}

/* ============================================================================
   6. NOTIFICATION CENTER & DYNAMIC ISLAND TOAST
   ============================================================================ */

export type NotificationAction =
  | { type: "tab"; tab: PortalTabId; subTab?: string }
  | { type: "cbtBoard"; challengeId: string }
  | { type: "challengeDetail"; challengeId: string }
  | { type: "challengeInvite"; code: string }
  | { type: "examPrep"; examId: string }
  | { type: "profile" }
  | { type: "expand" }
  | { type: "openNotif" };

export interface PortalNotification {
  id: string;
  category: NotificationCategory;
  group: NotificationTimeGroup;
  time: string;
  unread: boolean;
  pinned: boolean;
  highPriority: boolean;
  icon: PortalIconName;
  title: string;
  body: string;
  meta: string;
  ctaLabel: string;
  action: NotificationAction;
}

export interface NotificationPreferences {
  examCountdowns: boolean;
  newScores: boolean;
  cbtAlerts: boolean;
  streakNudges: boolean;
  schoolNotices: boolean;
  quietHours: boolean;
}
