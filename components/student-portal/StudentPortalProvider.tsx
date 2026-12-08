"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { useOrganization } from "@/hooks/useOrganization";
import { useAuth } from "@/hooks/useAuth";
import {
  createEmptyOfficialAcademics,
  createEmptyTrackRecordPeriods,
  fetchLiveStudentPortalBootstrap,
  persistChallengeAttempt,
  persistChallengeEnter,
  persistClearReadNotifications,
  persistExamPrepToggle,
  persistNotificationPatch,
  persistNotificationPrefs,
  persistNotificationsReadAll,
  persistPracticeResult,
  triggerLiveTestPush,
} from "@/lib/student-portal-data";
import {
  CANONICAL_HQB_SUBJECTS,
  DEFAULT_NOTIFICATION_PREFS,
  EMPTY_EXAM_STRENGTH,
  EMPTY_SUBJECT_STRENGTH,
  getDefaultTopicsForSubject,
  getSubjectVisualMeta,
} from "@/lib/student-portal-constants";
import type {
  CbtAttemptResult,
  CbtChallenge,
  ExamBoard,
  ExamStrengthStat,
  IncomingExam,
  LeaderboardTier,
  NotificationAction,
  NotificationCategory,
  NotificationPreferences,
  OfficialAcademicsData,
  PortalIconName,
  PortalNotification,
  PortalTabId,
  PracticeSubject,
  SchoolRankEntry,
  StudentBadge,
  StudentProfile,
  SubjectStrengthStat,
  SyllabusTopic,
  TrackRecordPeriodKey,
  TrackRecordPeriodSummary,
  WeeklyStudyPoint,
} from "@/types/student-portal";

export interface FloatingXpEvent {
  id: number;
  label: string;
}

export interface PracticeLaunchConfig {
  board: ExamBoard;
  subject: PracticeSubject;
  topicName?: string;
}

interface PushNotificationInput {
  category: NotificationCategory;
  icon: PortalIconName;
  title: string;
  body: string;
  meta?: string;
  ctaLabel?: string;
  action?: NotificationAction;
}

interface StudentPortalContextValue {
  slug: string;
  portalLoading: boolean;
  student: StudentProfile;
  academics: OfficialAcademicsData;
  setAcademicsData: (next: OfficialAcademicsData) => void;
  refreshPortalBootstrap: () => Promise<void>;

  // Practice & Track Record (100% live DB)
  examStrength: Record<ExamBoard, ExamStrengthStat>;
  subjectStrength: Record<string, SubjectStrengthStat>;
  weeklyStudyData: WeeklyStudyPoint[];
  trackRecordPeriods: Record<TrackRecordPeriodKey, TrackRecordPeriodSummary>;
  totalStudyMinutes: number;
  syllabusTopics: Record<string, SyllabusTopic[]>;
  recordPracticeAnswer: (params: {
    board: ExamBoard;
    subject: PracticeSubject;
    correct: boolean;
    xpDelta: number;
  }) => void;
  recordPracticeSessionComplete: (params: {
    board: ExamBoard;
    subject: PracticeSubject;
    attempted: number;
    correct: number;
    studyMinutes: number;
  }) => void;

  // CBT Arena & Multiplayer Challenge Rooms (100% live DB)
  cbtChallenges: CbtChallenge[];
  cbtAttempts: CbtAttemptResult[];
  selectedBoardChallengeId: string;
  setSelectedBoardChallengeId: (id: string) => void;
  enterChallenge: (challengeId: string) => void;
  recordCbtAttemptResult: (challengeId: string, result: CbtAttemptResult) => void;
  upsertChallengeInState: (challenge: CbtChallenge) => void;
  syncProfileFromServer: (profile: { xp: number; streakDays: number; level?: number; nextLevelXp?: number }) => void;

  // School Ranks (100% live DB)
  schoolRanks: SchoolRankEntry[];

  // Gamification & FX
  awardXp: (amount: number, opts?: { showPopup?: boolean; confettiCount?: number }) => void;
  confettiTrigger: { seq: number; count: number };
  triggerConfetti: (count?: number) => void;
  floatingXpQueue: FloatingXpEvent[];
  showFloatingXp: (label: string) => void;

  // Incoming Exams & Prep Checklist
  toggleExamChecklistItem: (examId: string, itemId: string) => void;

  // Notifications & Dynamic Island (100% live DB)
  notifications: PortalNotification[];
  unreadCount: number;
  notifPrefs: NotificationPreferences;
  dynamicIslandItem: PortalNotification | null;
  dismissDynamicIsland: () => void;
  pushLiveNotification: (input: PushNotificationInput) => PortalNotification;
  markAllNotificationsRead: () => void;
  clearReadNotifications: () => void;
  markNotificationRead: (id: string) => void;
  toggleNotificationRead: (id: string) => void;
  toggleNotificationPin: (id: string) => void;
  dismissNotification: (id: string) => void;
  toggleNotificationPref: (key: keyof NotificationPreferences) => void;
  sendTestPushAlert: () => void;
  executeNotificationAction: (notifId: string) => void;

  // Navigation & Global Overlays
  navigateToTab: (tab: PortalTabId, subTab?: string) => void;
  notifDrawerOpen: boolean;
  setNotifDrawerOpen: (open: boolean) => void;
  notifPrefsOpen: boolean;
  setNotifPrefsOpen: (open: boolean) => void;
  profileOpen: boolean;
  setProfileOpen: (open: boolean) => void;
  activeExamModalId: string | null;
  setActiveExamModalId: (id: string | null) => void;
  activeChallengeSheetId: string | null;
  setActiveChallengeSheetId: (id: string | null) => void;
  activePracticeLaunch: PracticeLaunchConfig | null;
  setActivePracticeLaunch: (config: PracticeLaunchConfig | null) => void;
  activeCbtArenaChallengeId: string | null;
  setActiveCbtArenaChallengeId: (id: string | null) => void;
  createChallengeModalOpen: boolean;
  setCreateChallengeModalOpen: (open: boolean) => void;
  activePeerInviteCode: string | null;
  setActivePeerInviteCode: (code: string | null) => void;
  activePeerPlayCode: string | null;
  setActivePeerPlayCode: (code: string | null) => void;
  expandedNotifId: string | null;
  setExpandedNotifId: (id: string | null) => void;
}

const StudentPortalContext = createContext<StudentPortalContextValue | null>(null);

function computeInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

function buildTabHref(slug: string, tab: PortalTabId, subTab?: string): string {
  const base = `/dashboard/school/${encodeURIComponent(slug)}`;
  if (tab === "home") return base;
  const path = `${base}/student/${tab}`;
  return subTab ? `${path}?tab=${encodeURIComponent(subTab)}` : path;
}

function safeTrimmedString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

const DEFAULT_WEEKLY_STUDY: WeeklyStudyPoint[] = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
].map((day) => ({ day, hrs: 0, pct: 8 }));

export function StudentPortalProvider({
  slug,
  children,
}: {
  slug: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const { currentOrg, currentStudent } = useOrganization();
  const { user } = useAuth();

  const [portalLoading, setPortalLoading] = useState(true);
  const [liveStudentId, setLiveStudentId] = useState<string>("");
  const [xp, setXp] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [levelTitle, setLevelTitle] = useState<string>("Level 1 Scholar");
  const [nextLevelXp, setNextLevelXp] = useState<number>(500);
  const [badges, setBadges] = useState<StudentBadge[]>([]);
  const [totalStudyMinutes, setTotalStudyMinutes] = useState<number>(0);

  // Derive live student identity strictly from authenticated session/org (zero fake mock names)
  const baseStudent = useMemo<StudentProfile>(() => {
    const rawFirst = safeTrimmedString(currentStudent?.firstName);
    const rawLast = safeTrimmedString(currentStudent?.lastName);
    const joinedName = `${rawFirst} ${rawLast}`.trim();
    const fullName = joinedName || safeTrimmedString(user?.name) || "Student";
    const firstName = rawFirst || fullName.split(/\s+/)[0] || "Student";
    const className = safeTrimmedString(currentStudent?.classLevel?.name) || "Student";
    const rawLevel = safeTrimmedString(currentStudent?.classLevel?.level);
    const classShort = rawLevel || className.split(" ").slice(0, 2).join(" ") || "Class";
    const schoolName = safeTrimmedString(currentOrg?.name) || "Hanoled School";

    return {
      id: liveStudentId || safeTrimmedString(currentStudent?.id),
      name: fullName,
      firstName,
      initials: computeInitials(fullName),
      classLevel: className,
      classShort,
      school: schoolName,
      city: "",
      state: "",
      studentId: safeTrimmedString(currentStudent?.admissionNumber) || "—",
      streak,
      xp,
      nextLevelXp,
      levelTitle,
      badges,
    };
  }, [
    badges,
    currentOrg?.name,
    currentStudent,
    levelTitle,
    liveStudentId,
    nextLevelXp,
    streak,
    user?.name,
    xp,
  ]);

  const student = baseStudent;

  // Official School Academics state (100% live)
  const [academics, setAcademics] = useState<OfficialAcademicsData>(() =>
    createEmptyOfficialAcademics(),
  );

  // Practice & Track Record state (100% live)
  const [examStrength, setExamStrength] = useState<Record<ExamBoard, ExamStrengthStat>>(
    () => ({
      WAEC: { ...EMPTY_EXAM_STRENGTH.WAEC },
      NECO: { ...EMPTY_EXAM_STRENGTH.NECO },
      JAMB: { ...EMPTY_EXAM_STRENGTH.JAMB },
    }),
  );
  const [subjectStrength, setSubjectStrength] = useState<
    Record<string, SubjectStrengthStat>
  >(() => ({
    Mathematics: { ...EMPTY_SUBJECT_STRENGTH.Mathematics },
    English: { ...EMPTY_SUBJECT_STRENGTH.English },
    Physics: { ...EMPTY_SUBJECT_STRENGTH.Physics },
    Chemistry: { ...EMPTY_SUBJECT_STRENGTH.Chemistry },
    Biology: { ...EMPTY_SUBJECT_STRENGTH.Biology },
  }));
  const [weeklyStudyData, setWeeklyStudyData] =
    useState<WeeklyStudyPoint[]>(DEFAULT_WEEKLY_STUDY);
  const [trackRecordPeriods, setTrackRecordPeriods] = useState<
    Record<TrackRecordPeriodKey, TrackRecordPeriodSummary>
  >(() => createEmptyTrackRecordPeriods());
  const [syllabusTopics, setSyllabusTopics] = useState<
    Record<string, SyllabusTopic[]>
  >(() => {
    const initial: Record<string, SyllabusTopic[]> = {};
    for (const s of CANONICAL_HQB_SUBJECTS) {
      initial[s.label] = getDefaultTopicsForSubject(s.label);
    }
    return initial;
  });

  // CBT Arena & Multiplayer Rooms state (100% live)
  const [rawCbtChallenges, setCbtChallenges] = useState<CbtChallenge[]>([]);
  const [cbtAttempts, setCbtAttempts] = useState<CbtAttemptResult[]>([]);
  const [selectedBoardChallengeId, setSelectedBoardChallengeId] = useState<string>("");

  // School Ranks (100% live)
  const [rawSchoolRanks, setSchoolRanks] = useState<SchoolRankEntry[]>([]);

  // Notifications & Dynamic Island (100% live)
  const [notifications, setNotifications] = useState<PortalNotification[]>([]);
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferences>(
    DEFAULT_NOTIFICATION_PREFS,
  );
  const [dynamicIslandItem, setDynamicIslandItem] = useState<PortalNotification | null>(null);
  const islandTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // FX state
  const [confettiTrigger, setConfettiTrigger] = useState<{ seq: number; count: number }>({
    seq: 0,
    count: 0,
  });
  const [floatingXpQueue, setFloatingXpQueue] = useState<FloatingXpEvent[]>([]);
  const xpEventSeqRef = useRef(0);

  // Global overlays / modals
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);
  const [notifPrefsOpen, setNotifPrefsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [activeExamModalId, setActiveExamModalId] = useState<string | null>(null);
  const [activeChallengeSheetId, setActiveChallengeSheetId] = useState<string | null>(null);
  const [activePracticeLaunch, setActivePracticeLaunch] =
    useState<PracticeLaunchConfig | null>(null);
  const [activeCbtArenaChallengeId, setActiveCbtArenaChallengeId] = useState<string | null>(
    null,
  );
  const [createChallengeModalOpen, setCreateChallengeModalOpen] = useState(false);
  const [activePeerInviteCode, setActivePeerInviteCode] = useState<string | null>(null);
  const [activePeerPlayCode, setActivePeerPlayCode] = useState<string | null>(null);
  const [expandedNotifId, setExpandedNotifId] = useState<string | null>(null);

  const applyHydrationBundle = useCallback(
    (bundle: Awaited<ReturnType<typeof fetchLiveStudentPortalBootstrap>>) => {
      if (bundle.studentId) setLiveStudentId(bundle.studentId);
      setXp(bundle.xp);
      setStreak(bundle.streakDays);
      setLevelTitle(bundle.levelTitle);
      setNextLevelXp(bundle.nextLevelXp);
      setTotalStudyMinutes(bundle.totalStudyMinutes);
      setBadges(bundle.badges);
      setNotifPrefs(bundle.notifPrefs);
      setAcademics(bundle.academics);
      setExamStrength(bundle.examStrength);
      setSubjectStrength(bundle.subjectStrength);
      setWeeklyStudyData(bundle.weeklyStudyData);
      setTrackRecordPeriods(bundle.trackRecordPeriods);
      setSyllabusTopics(bundle.syllabusTopics);
      setCbtChallenges(bundle.cbtChallenges);
      setSelectedBoardChallengeId((prev) =>
        prev && bundle.cbtChallenges.some((c) => c.id === prev)
          ? prev
          : bundle.cbtChallenges[0]?.id ?? "",
      );
      setSchoolRanks(bundle.schoolRanks);
      setNotifications(bundle.notifications);
    },
    [],
  );

  const refreshPortalBootstrap = useCallback(async () => {
    if (!slug) return;
    try {
      const bundle = await fetchLiveStudentPortalBootstrap(slug, { forceRefresh: true });
      applyHydrationBundle(bundle);
    } catch {
      // Keep current state on transient network failure
    }
  }, [applyHydrationBundle, slug]);

  // Single batched live hydrate on mount / school switch
  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    fetchLiveStudentPortalBootstrap(slug)
      .then((bundle) => {
        if (!cancelled) {
          applyHydrationBundle(bundle);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setPortalLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [applyHydrationBundle, slug]);

  useEffect(() => {
    return () => {
      if (islandTimerRef.current) clearTimeout(islandTimerRef.current);
    };
  }, []);

  const cbtChallenges = useMemo<CbtChallenge[]>(
    () =>
      rawCbtChallenges.map((ch) => ({
        ...ch,
        board: ch.board.map((entry) =>
          entry.isMe
            ? {
                ...entry,
                name: baseStudent.name,
                initials: baseStudent.initials,
                school: baseStudent.school,
                classBadge: baseStudent.classShort,
              }
            : entry,
        ),
      })),
    [
      baseStudent.classShort,
      baseStudent.initials,
      baseStudent.name,
      baseStudent.school,
      rawCbtChallenges,
    ],
  );

  const schoolRanks = useMemo<SchoolRankEntry[]>(
    () =>
      rawSchoolRanks.map((entry) =>
        entry.isMe
          ? {
              ...entry,
              name: baseStudent.name,
              initials: baseStudent.initials,
              classLevel: baseStudent.classShort,
            }
          : entry,
      ),
    [baseStudent.classShort, baseStudent.initials, baseStudent.name, rawSchoolRanks],
  );

  const unreadCount = useMemo(
    () => notifications.reduce((acc, item) => (item.unread ? acc + 1 : acc), 0),
    [notifications],
  );

  const triggerConfetti = useCallback((count = 42) => {
    setConfettiTrigger((prev) => ({ seq: prev.seq + 1, count }));
  }, []);

  const showFloatingXp = useCallback((label: string) => {
    const id = ++xpEventSeqRef.current;
    setFloatingXpQueue((prev) => [...prev, { id, label }]);
    setTimeout(() => {
      setFloatingXpQueue((prev) => prev.filter((item) => item.id !== id));
    }, 1100);
  }, []);

  const syncProfileFromServer = useCallback(
    (profile: { xp: number; streakDays: number; level?: number; nextLevelXp?: number }) => {
      setXp(profile.xp);
      setStreak(profile.streakDays);
      if (typeof profile.level === "number") {
        setLevelTitle(`Level ${profile.level} Scholar`);
      }
      if (typeof profile.nextLevelXp === "number") {
        setNextLevelXp(profile.nextLevelXp);
      }
      setSchoolRanks((ranks) =>
        ranks.map((entry) =>
          entry.isMe ? { ...entry, streak: profile.streakDays, scores: { ...entry.scores, Overall: profile.xp } } : entry,
        ),
      );
    },
    [],
  );

  const awardXp = useCallback(
    (amount: number, opts?: { showPopup?: boolean; confettiCount?: number }) => {
      if (amount <= 0) return;
      setXp((prev) => {
        const nextXp = prev + amount;
        setSchoolRanks((ranks) =>
          ranks.map((entry) =>
            entry.isMe
              ? { ...entry, scores: { ...entry.scores, Overall: nextXp } }
              : entry,
          ),
        );
        return nextXp;
      });
      if (opts?.showPopup !== false) {
        showFloatingXp(`+${amount} XP`);
      }
      if (opts?.confettiCount && opts.confettiCount > 0) {
        triggerConfetti(opts.confettiCount);
      }
    },
    [showFloatingXp, triggerConfetti],
  );

  const dismissDynamicIsland = useCallback(() => {
    if (islandTimerRef.current) {
      clearTimeout(islandTimerRef.current);
      islandTimerRef.current = null;
    }
    setDynamicIslandItem(null);
  }, []);

  const pushLiveNotification = useCallback(
    (input: PushNotificationInput): PortalNotification => {
      const item: PortalNotification = {
        id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        category: input.category,
        group: "Today",
        time: "Just now",
        unread: true,
        pinned: false,
        highPriority: false,
        icon: input.icon,
        title: input.title,
        body: input.body,
        meta: input.meta ?? `Hanoled Live Alert • ${baseStudent.school}`,
        ctaLabel: input.ctaLabel ?? "Open",
        action: input.action ?? { type: "openNotif" },
      };

      setNotifications((prev) => [item, ...prev]);

      if (!notifPrefs.quietHours) {
        if (islandTimerRef.current) clearTimeout(islandTimerRef.current);
        setDynamicIslandItem(item);
        islandTimerRef.current = setTimeout(() => {
          setDynamicIslandItem(null);
          islandTimerRef.current = null;
        }, 4200);
      }

      return item;
    },
    [baseStudent.school, notifPrefs.quietHours],
  );

  const navigateToTab = useCallback(
    (tab: PortalTabId, subTab?: string) => {
      setNotifDrawerOpen(false);
      router.push(buildTabHref(slug, tab, subTab));
    },
    [router, slug],
  );

  const upsertChallengeInState = useCallback((challenge: CbtChallenge) => {
    setCbtChallenges((prev) => {
      const exists = prev.some((c) => c.id === challenge.id);
      if (exists) {
        return prev.map((c) => (c.id === challenge.id ? challenge : c));
      }
      return [challenge, ...prev];
    });
  }, []);

  const recordPracticeAnswer = useCallback(
    ({
      board,
      subject,
      correct,
      xpDelta,
    }: {
      board: ExamBoard;
      subject: PracticeSubject;
      correct: boolean;
      xpDelta: number;
    }) => {
      setSubjectStrength((prev) => {
        const cur = prev[subject] ?? {
          attempted: 0,
          correct: 0,
          topics: getDefaultTopicsForSubject(subject).length,
          mcqs: 0,
          ...getSubjectVisualMeta(subject),
        };
        return {
          ...prev,
          [subject]: {
            ...cur,
            attempted: cur.attempted + 1,
            correct: cur.correct + (correct ? 1 : 0),
            mcqs: cur.mcqs + 1,
          },
        };
      });

      setExamStrength((prev) => {
        const cur = prev[board];
        if (!cur) return prev;
        const nextAttempted = cur.attempted + 1;
        const nextCorrect = cur.correct + (correct ? 1 : 0);
        return {
          ...prev,
          [board]: {
            ...cur,
            attempted: nextAttempted,
            correct: nextCorrect,
            readiness: Math.min(100, Math.round((nextCorrect / nextAttempted) * 100)),
          },
        };
      });

      if (correct && xpDelta > 0) {
        awardXp(xpDelta, { showPopup: true, confettiCount: 24 });
      }
    },
    [awardXp],
  );

  const recordPracticeSessionComplete = useCallback(
    ({
      board,
      subject,
      attempted,
      correct,
      studyMinutes,
    }: {
      board: ExamBoard;
      subject: PracticeSubject;
      attempted: number;
      correct: number;
      studyMinutes: number;
    }) => {
      setTotalStudyMinutes((m) => m + Math.max(1, studyMinutes));
      void persistPracticeResult(slug, {
        board,
        subject,
        attempted,
        correct,
        studyMinutes: Math.max(1, studyMinutes),
        completedSession: true,
      }).then((saved) => {
        if (saved?.profile) {
          syncProfileFromServer(saved.profile);
        }
      });
    },
    [slug, syncProfileFromServer],
  );

  const enterChallenge = useCallback(
    (challengeId: string) => {
      setCbtChallenges((prev) =>
        prev.map((ch) =>
          ch.id === challengeId && !ch.entered
            ? { ...ch, entered: true, participants: ch.participants + 1 }
            : ch,
        ),
      );
      void persistChallengeEnter(slug, challengeId).then((updated) => {
        if (updated) upsertChallengeInState(updated);
      });
    },
    [slug, upsertChallengeInState],
  );

  const recordCbtAttemptResult = useCallback(
    (challengeId: string, result: CbtAttemptResult) => {
      setCbtAttempts((prev) => [result, ...prev]);

      let shortName = "CBT Challenge";
      let challengeSubject: string | undefined;
      let challengeBoard: CbtChallenge["examBoard"];
      setCbtChallenges((prev) =>
        prev.map((ch) => {
          if (ch.id !== challengeId) return ch;
          shortName = ch.shortName;
          challengeSubject = ch.subject;
          challengeBoard = ch.examBoard;
          const hasMe = ch.board.some((entry) => entry.isMe);
          const nextBoard = hasMe
            ? ch.board.map((entry) =>
                entry.isMe
                  ? {
                      ...entry,
                      pts: Math.max(entry.pts, result.totalPts),
                      acc: result.accuracy,
                      speed: result.avgSpeed,
                    }
                  : entry,
              )
            : [
                ...ch.board,
                {
                  id: `me-${Date.now()}`,
                  name: baseStudent.name,
                  initials: baseStudent.initials,
                  school: baseStudent.school,
                  tier: (baseStudent.classShort.startsWith("JSS")
                    ? "JSS 1–3"
                    : "SS 1–3") as LeaderboardTier,
                  classBadge: baseStudent.classShort,
                  pts: result.totalPts,
                  acc: result.accuracy,
                  speed: result.avgSpeed,
                  avatarBgClass: "bg-[#171714]",
                  isMe: true,
                },
              ];

          return {
            ...ch,
            entered: true,
            board: nextBoard,
          };
        }),
      );

      awardXp(40, { showPopup: true, confettiCount: 55 });
      pushLiveNotification({
        category: "Challenges",
        icon: "trophy",
        title: `CBT Score Posted: ${shortName}`,
        body: `You scored ${result.totalPts} CBT pts (${result.accuracy}% accuracy, ${result.avgSpeed}/q).`,
        meta: "Live CBT Leaderboard updated • +40 XP awarded",
        ctaLabel: "View Board",
        action: { type: "cbtBoard", challengeId },
      });

      void persistChallengeAttempt(slug, challengeId, {
        pts: result.totalPts,
        correct: result.correctCount,
        total: result.totalQuestions,
        avgSpeed: result.avgSpeed,
        subject: challengeSubject,
        examBoard: challengeBoard,
      }).then((saved) => {
        if (saved?.challenge) upsertChallengeInState(saved.challenge);
        if (saved?.profile) syncProfileFromServer(saved.profile);
      });
    },
    [
      awardXp,
      baseStudent.classShort,
      baseStudent.initials,
      baseStudent.name,
      baseStudent.school,
      pushLiveNotification,
      slug,
      syncProfileFromServer,
      upsertChallengeInState,
    ],
  );

  const toggleExamChecklistItem = useCallback(
    (examId: string, itemId: string) => {
      let toggledExam: IncomingExam | null = null;
      let toggledText = "";
      let becameDone = false;

      setAcademics((prev) => ({
        ...prev,
        incomingExams: prev.incomingExams.map((ex) => {
          if (ex.id !== examId) return ex;
          const nextChecklist = ex.checklist.map((item) => {
            if (item.id !== itemId) return item;
            const nextDone = !item.done;
            toggledExam = ex;
            toggledText = item.text;
            becameDone = nextDone;
            return { ...item, done: nextDone };
          });
          return { ...ex, checklist: nextChecklist };
        }),
      }));

      if (toggledExam) {
        const ex = toggledExam as IncomingExam;
        void persistExamPrepToggle(slug, {
          examRefId: ex.id,
          itemKey: itemId,
          title: toggledText,
          done: becameDone,
        }).then((saved) => {
          if (saved) {
            if (saved.xpEarned > 0) {
              showFloatingXp(`+${saved.xpEarned} XP`);
              triggerConfetti(22);
            }
            setXp(saved.xp);
            setStreak(saved.streakDays);
          }
        });

        if (becameDone) {
          pushLiveNotification({
            category: "Exams",
            icon: "check-square",
            title: "Exam Prep Updated",
            body: `Checked off "${toggledText}" for ${ex.title}.`,
            meta: `${ex.board} • ${ex.date} at ${ex.venue}`,
            ctaLabel: "Open Prep",
            action: { type: "examPrep", examId: ex.id },
          });
        }
      }
    },
    [pushLiveNotification, showFloatingXp, slug, triggerConfetti],
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => (n.unread ? { ...n, unread: false } : n)));
    void persistNotificationsReadAll(slug);
  }, [slug]);

  const clearReadNotifications = useCallback(() => {
    setNotifications((prev) => prev.filter((n) => n.unread || n.pinned));
    void persistClearReadNotifications(slug);
  }, [slug]);

  const markNotificationRead = useCallback(
    (id: string) => {
      setNotifications((prev) =>
        prev.map((n) => (n.id === id && n.unread ? { ...n, unread: false } : n)),
      );
      if (!id.startsWith("n-")) {
        void persistNotificationPatch(slug, id, { unread: false });
      }
    },
    [slug],
  );

  const toggleNotificationRead = useCallback(
    (id: string) => {
      let nextUnread = false;
      setNotifications((prev) =>
        prev.map((n) => {
          if (n.id !== id) return n;
          nextUnread = !n.unread;
          return { ...n, unread: nextUnread };
        }),
      );
      if (!id.startsWith("n-")) {
        void persistNotificationPatch(slug, id, { unread: nextUnread });
      }
    },
    [slug],
  );

  const toggleNotificationPin = useCallback(
    (id: string) => {
      let nextPinned = false;
      setNotifications((prev) =>
        prev.map((n) => {
          if (n.id !== id) return n;
          nextPinned = !n.pinned;
          return { ...n, pinned: nextPinned };
        }),
      );
      if (!id.startsWith("n-")) {
        void persistNotificationPatch(slug, id, { pinned: nextPinned });
      }
    },
    [slug],
  );

  const dismissNotification = useCallback(
    (id: string) => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      setExpandedNotifId((prev) => (prev === id ? null : prev));
      if (!id.startsWith("n-")) {
        void persistNotificationPatch(slug, id, { dismissed: true });
      }
    },
    [slug],
  );

  const toggleNotificationPref = useCallback(
    (key: keyof NotificationPreferences) => {
      setNotifPrefs((prev) => {
        const nextVal = !prev[key];
        void persistNotificationPrefs(slug, { [key]: nextVal });
        return { ...prev, [key]: nextVal };
      });
    },
    [slug],
  );

  const sendTestPushAlert = useCallback(() => {
    setNotifPrefsOpen(false);
    void triggerLiveTestPush(slug).then((serverNotif) => {
      if (serverNotif) {
        setNotifications((prev) => [serverNotif, ...prev]);
        if (!notifPrefs.quietHours) {
          if (islandTimerRef.current) clearTimeout(islandTimerRef.current);
          setDynamicIslandItem(serverNotif);
          islandTimerRef.current = setTimeout(() => {
            setDynamicIslandItem(null);
            islandTimerRef.current = null;
          }, 4200);
        }
      } else {
        pushLiveNotification({
          category: "Challenges",
          icon: "zap",
          title: "Live push alerts active",
          body: "You will get updates when friends join your challenges or school results publish.",
          meta: `Verified • ${baseStudent.school}`,
          ctaLabel: "View Challenges",
          action: { type: "tab", tab: "ranks", subTab: "list" },
        });
      }
    });
  }, [baseStudent.school, notifPrefs.quietHours, pushLiveNotification, slug]);

  const executeNotificationAction = useCallback(
    (notifId: string) => {
      const target = notifications.find((n) => n.id === notifId);
      if (!target) return;

      markNotificationRead(notifId);
      dismissDynamicIsland();

      const act = target.action;
      if (!act || act.type === "expand") {
        setExpandedNotifId(notifId);
        return;
      }
      if (act.type === "openNotif") {
        setNotifDrawerOpen(true);
        return;
      }

      setNotifDrawerOpen(false);
      if (act.type === "tab") {
        navigateToTab(act.tab, act.subTab);
      } else if (act.type === "cbtBoard") {
        setSelectedBoardChallengeId(act.challengeId);
        navigateToTab("ranks", "boards");
      } else if (act.type === "challengeDetail") {
        navigateToTab("ranks", "list");
        setTimeout(() => setActiveChallengeSheetId(act.challengeId), 120);
      } else if (act.type === "challengeInvite") {
        setActivePeerInviteCode(act.code);
      } else if (act.type === "examPrep") {
        navigateToTab("home");
        setTimeout(() => setActiveExamModalId(act.examId), 120);
      } else if (act.type === "profile") {
        setProfileOpen(true);
      }
    },
    [dismissDynamicIsland, markNotificationRead, navigateToTab, notifications],
  );

  const value = useMemo<StudentPortalContextValue>(
    () => ({
      slug,
      portalLoading,
      student,
      academics,
      setAcademicsData: setAcademics,
      refreshPortalBootstrap,
      examStrength,
      subjectStrength,
      weeklyStudyData,
      trackRecordPeriods,
      totalStudyMinutes,
      syllabusTopics,
      recordPracticeAnswer,
      recordPracticeSessionComplete,
      cbtChallenges,
      cbtAttempts,
      selectedBoardChallengeId,
      setSelectedBoardChallengeId,
      enterChallenge,
      recordCbtAttemptResult,
      upsertChallengeInState,
      syncProfileFromServer,
      schoolRanks,
      awardXp,
      confettiTrigger,
      triggerConfetti,
      floatingXpQueue,
      showFloatingXp,
      toggleExamChecklistItem,
      notifications,
      unreadCount,
      notifPrefs,
      dynamicIslandItem,
      dismissDynamicIsland,
      pushLiveNotification,
      markAllNotificationsRead,
      clearReadNotifications,
      markNotificationRead,
      toggleNotificationRead,
      toggleNotificationPin,
      dismissNotification,
      toggleNotificationPref,
      sendTestPushAlert,
      executeNotificationAction,
      navigateToTab,
      notifDrawerOpen,
      setNotifDrawerOpen,
      notifPrefsOpen,
      setNotifPrefsOpen,
      profileOpen,
      setProfileOpen,
      activeExamModalId,
      setActiveExamModalId,
      activeChallengeSheetId,
      setActiveChallengeSheetId,
      activePracticeLaunch,
      setActivePracticeLaunch,
      activeCbtArenaChallengeId,
      setActiveCbtArenaChallengeId,
      createChallengeModalOpen,
      setCreateChallengeModalOpen,
      activePeerInviteCode,
      setActivePeerInviteCode,
      activePeerPlayCode,
      setActivePeerPlayCode,
      expandedNotifId,
      setExpandedNotifId,
    }),
    [
      academics,
      activeCbtArenaChallengeId,
      activeChallengeSheetId,
      activeExamModalId,
      activePeerInviteCode,
      activePeerPlayCode,
      activePracticeLaunch,
      awardXp,
      cbtAttempts,
      cbtChallenges,
      clearReadNotifications,
      confettiTrigger,
      createChallengeModalOpen,
      dismissDynamicIsland,
      dismissNotification,
      dynamicIslandItem,
      enterChallenge,
      examStrength,
      executeNotificationAction,
      expandedNotifId,
      floatingXpQueue,
      markAllNotificationsRead,
      markNotificationRead,
      navigateToTab,
      notifDrawerOpen,
      notifPrefs,
      notifPrefsOpen,
      notifications,
      portalLoading,
      profileOpen,
      pushLiveNotification,
      recordCbtAttemptResult,
      recordPracticeAnswer,
      recordPracticeSessionComplete,
      refreshPortalBootstrap,
      schoolRanks,
      selectedBoardChallengeId,
      sendTestPushAlert,
      showFloatingXp,
      slug,
      student,
      subjectStrength,
      syllabusTopics,
      syncProfileFromServer,
      toggleExamChecklistItem,
      toggleNotificationPin,
      toggleNotificationPref,
      toggleNotificationRead,
      totalStudyMinutes,
      trackRecordPeriods,
      triggerConfetti,
      unreadCount,
      upsertChallengeInState,
      weeklyStudyData,
    ],
  );

  return (
    <StudentPortalContext.Provider value={value}>
      {children}
    </StudentPortalContext.Provider>
  );
}

export function useStudentPortal(): StudentPortalContextValue {
  const ctx = useContext(StudentPortalContext);
  if (!ctx) {
    throw new Error("useStudentPortal must be used within a StudentPortalProvider");
  }
  return ctx;
}
