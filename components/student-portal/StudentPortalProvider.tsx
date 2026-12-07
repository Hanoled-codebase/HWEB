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
import { fetchHybridOfficialAcademics } from "@/lib/student-portal-data";
import {
  DEFAULT_NOTIFICATION_PREFS,
  DEFAULT_STUDENT_PROFILE,
  INITIAL_CBT_ARENA_DATA,
  INITIAL_EXAM_STRENGTH,
  INITIAL_NOTIFICATIONS,
  INITIAL_SCHOOL_RANKS,
  INITIAL_SUBJECT_STRENGTH,
  MOCK_OFFICIAL_ACADEMICS,
} from "@/lib/mock/student-portal";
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
  StudentProfile,
  SubjectStrengthStat,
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
  student: StudentProfile;
  academics: OfficialAcademicsData;
  setAcademicsData: (next: OfficialAcademicsData) => void;

  // Practice & Track Record
  examStrength: Record<ExamBoard, ExamStrengthStat>;
  subjectStrength: Record<PracticeSubject, SubjectStrengthStat>;
  recordPracticeAnswer: (params: {
    board: ExamBoard;
    subject: PracticeSubject;
    correct: boolean;
    xpDelta: number;
  }) => void;

  // CBT Arena (strictly separate from Official School Academics)
  cbtChallenges: CbtChallenge[];
  cbtAttempts: CbtAttemptResult[];
  selectedBoardChallengeId: string;
  setSelectedBoardChallengeId: (id: string) => void;
  enterChallenge: (challengeId: string) => void;
  recordCbtAttemptResult: (challengeId: string, result: CbtAttemptResult) => void;

  // School Ranks
  schoolRanks: SchoolRankEntry[];

  // Gamification & FX
  awardXp: (amount: number, opts?: { showPopup?: boolean; confettiCount?: number }) => void;
  confettiTrigger: { seq: number; count: number };
  triggerConfetti: (count?: number) => void;
  floatingXpQueue: FloatingXpEvent[];
  showFloatingXp: (label: string) => void;

  // Incoming Exams & Prep Checklist
  toggleExamChecklistItem: (examId: string, itemId: string) => void;

  // Notifications & Dynamic Island
  notifications: PortalNotification[];
  unreadCount: number;
  notifPrefs: NotificationPreferences;
  dynamicIslandItem: PortalNotification | null;
  dismissDynamicIsland: () => void;
  pushLiveNotification: (input: PushNotificationInput) => PortalNotification;
  markAllNotificationsRead: () => void;
  clearReadNotifications: () => void;
  restoreSampleNotifications: () => void;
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

  // Derive live student identity with clean fallback to prototype defaults
  // Note: HSMS may return classLevel.level as a number (e.g. 1) rather than a string.
  const baseStudent = useMemo<StudentProfile>(() => {
    const rawFirst = safeTrimmedString(currentStudent?.firstName);
    const rawLast = safeTrimmedString(currentStudent?.lastName);
    const joinedName = `${rawFirst} ${rawLast}`.trim();
    const fullName =
      joinedName || safeTrimmedString(user?.name) || DEFAULT_STUDENT_PROFILE.name;
    const firstName =
      rawFirst || fullName.split(/\s+/)[0] || DEFAULT_STUDENT_PROFILE.firstName;
    const className =
      safeTrimmedString(currentStudent?.classLevel?.name) ||
      DEFAULT_STUDENT_PROFILE.classLevel;
    const rawLevel = safeTrimmedString(currentStudent?.classLevel?.level);
    const classShort =
      rawLevel ||
      className.split(" ").slice(0, 2).join(" ") ||
      DEFAULT_STUDENT_PROFILE.classShort;
    const schoolName =
      safeTrimmedString(currentOrg?.name) || DEFAULT_STUDENT_PROFILE.school;

    return {
      ...DEFAULT_STUDENT_PROFILE,
      name: fullName,
      firstName,
      initials: computeInitials(fullName),
      classLevel: className,
      classShort,
      school: schoolName,
      studentId:
        safeTrimmedString(currentStudent?.admissionNumber) ||
        DEFAULT_STUDENT_PROFILE.studentId,
    };
  }, [currentOrg?.name, currentStudent, user?.name]);

  const [xp, setXp] = useState<number>(DEFAULT_STUDENT_PROFILE.xp);
  const [streak] = useState<number>(DEFAULT_STUDENT_PROFILE.streak);

  const student = useMemo<StudentProfile>(
    () => ({ ...baseStudent, xp, streak }),
    [baseStudent, xp, streak]
  );

  // Official School Academics state (separate from CBT Arena)
  const [academics, setAcademics] = useState<OfficialAcademicsData>(() => ({
    ...MOCK_OFFICIAL_ACADEMICS,
    incomingExams: MOCK_OFFICIAL_ACADEMICS.incomingExams.map((ex) => ({
      ...ex,
      checklist: ex.checklist.map((item) => ({ ...item })),
    })),
  }));

  // Hydrate hybrid Official School Academics from live Hanoled/HCBT APIs once per school
  useEffect(() => {
    let cancelled = false;
    fetchHybridOfficialAcademics(slug)
      .then((live) => {
        if (!cancelled) {
          setAcademics(live);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [slug]);

  // Practice & Track Record state
  const [examStrength, setExamStrength] = useState<Record<ExamBoard, ExamStrengthStat>>(
    () => ({
      WAEC: { ...INITIAL_EXAM_STRENGTH.WAEC },
      NECO: { ...INITIAL_EXAM_STRENGTH.NECO },
      JAMB: { ...INITIAL_EXAM_STRENGTH.JAMB },
    })
  );
  const [subjectStrength, setSubjectStrength] = useState<
    Record<PracticeSubject, SubjectStrengthStat>
  >(() => ({
    Mathematics: { ...INITIAL_SUBJECT_STRENGTH.Mathematics },
    Physics: { ...INITIAL_SUBJECT_STRENGTH.Physics },
    Chemistry: { ...INITIAL_SUBJECT_STRENGTH.Chemistry },
    Biology: { ...INITIAL_SUBJECT_STRENGTH.Biology },
    English: { ...INITIAL_SUBJECT_STRENGTH.English },
  }));

  // CBT Arena state (strictly separate from Official School Academics)
  const [rawCbtChallenges, setCbtChallenges] = useState<CbtChallenge[]>(() =>
    INITIAL_CBT_ARENA_DATA.cbtChallenges.map((c) => ({
      ...c,
      board: c.board.map((entry) => ({ ...entry })),
    }))
  );
  const [cbtAttempts, setCbtAttempts] = useState<CbtAttemptResult[]>([]);
  const [selectedBoardChallengeId, setSelectedBoardChallengeId] = useState<string>(
    INITIAL_CBT_ARENA_DATA.cbtChallenges[0]?.id ?? "ch-ogun-math"
  );

  // School Ranks
  const [rawSchoolRanks, setSchoolRanks] = useState<SchoolRankEntry[]>(() =>
    INITIAL_SCHOOL_RANKS.map((entry) => ({ ...entry, scores: { ...entry.scores } }))
  );

  // Project live authenticated identity onto "isMe" rows without cascading effects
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
            : entry
        ),
      })),
    [baseStudent.classShort, baseStudent.initials, baseStudent.name, baseStudent.school, rawCbtChallenges]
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
          : entry
      ),
    [baseStudent.classShort, baseStudent.initials, baseStudent.name, rawSchoolRanks]
  );

  // Notifications & Dynamic Island
  const [notifications, setNotifications] = useState<PortalNotification[]>(() =>
    INITIAL_NOTIFICATIONS.map((n) => ({ ...n }))
  );
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferences>(
    DEFAULT_NOTIFICATION_PREFS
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
    null
  );
  const [expandedNotifId, setExpandedNotifId] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (islandTimerRef.current) clearTimeout(islandTimerRef.current);
    };
  }, []);

  const unreadCount = useMemo(
    () => notifications.reduce((acc, item) => (item.unread ? acc + 1 : acc), 0),
    [notifications]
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

  const awardXp = useCallback(
    (amount: number, opts?: { showPopup?: boolean; confettiCount?: number }) => {
      if (amount <= 0) return;
      setXp((prev) => {
        const nextXp = prev + amount;
        setSchoolRanks((ranks) =>
          ranks.map((entry) =>
            entry.isMe
              ? { ...entry, scores: { ...entry.scores, Overall: nextXp } }
              : entry
          )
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
    [showFloatingXp, triggerConfetti]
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
    [baseStudent.school, notifPrefs.quietHours]
  );

  const navigateToTab = useCallback(
    (tab: PortalTabId, subTab?: string) => {
      setNotifDrawerOpen(false);
      router.push(buildTabHref(slug, tab, subTab));
    },
    [router, slug]
  );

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
        const cur = prev[subject];
        if (!cur) return prev;
        return {
          ...prev,
          [subject]: {
            ...cur,
            attempted: cur.attempted + 1,
            correct: cur.correct + (correct ? 1 : 0),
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
            readiness: Math.min(99, Math.round((nextCorrect / nextAttempted) * 100)),
          },
        };
      });

      if (correct && xpDelta > 0) {
        awardXp(xpDelta, { showPopup: true, confettiCount: 28 });
      }
    },
    [awardXp]
  );

  const enterChallenge = useCallback((challengeId: string) => {
    setCbtChallenges((prev) =>
      prev.map((ch) =>
        ch.id === challengeId && !ch.entered
          ? { ...ch, entered: true, participants: ch.participants + 1 }
          : ch
      )
    );
  }, []);

  const recordCbtAttemptResult = useCallback(
    (challengeId: string, result: CbtAttemptResult) => {
      setCbtAttempts((prev) => [result, ...prev]);

      let shortName = "CBT Challenge";
      setCbtChallenges((prev) =>
        prev.map((ch) => {
          if (ch.id !== challengeId) return ch;
          shortName = ch.shortName;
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
                  : entry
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
        })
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
    },
    [awardXp, baseStudent.classShort, baseStudent.initials, baseStudent.name, baseStudent.school, pushLiveNotification]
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

      if (becameDone && toggledExam) {
        const ex = toggledExam as IncomingExam;
        awardXp(15, { showPopup: true, confettiCount: 22 });
        pushLiveNotification({
          category: "Exams",
          icon: "check-square",
          title: "Exam Prep Completed (+15 XP)",
          body: `Checked off "${toggledText}" for ${ex.title}.`,
          meta: `${ex.board} • ${ex.date} at ${ex.venue}`,
          ctaLabel: "Open Prep",
          action: { type: "examPrep", examId: ex.id },
        });
      }
    },
    [awardXp, pushLiveNotification]
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => (n.unread ? { ...n, unread: false } : n)));
  }, []);

  const clearReadNotifications = useCallback(() => {
    setNotifications((prev) => prev.filter((n) => n.unread || n.pinned));
  }, []);

  const restoreSampleNotifications = useCallback(() => {
    setNotifications(INITIAL_NOTIFICATIONS.map((n) => ({ ...n })));
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id && n.unread ? { ...n, unread: false } : n))
    );
  }, []);

  const toggleNotificationRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, unread: !n.unread } : n))
    );
  }, []);

  const toggleNotificationPin = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n))
    );
  }, []);

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    setExpandedNotifId((prev) => (prev === id ? null : prev));
  }, []);

  const toggleNotificationPref = useCallback((key: keyof NotificationPreferences) => {
    setNotifPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const sendTestPushAlert = useCallback(() => {
    setNotifPrefsOpen(false);
    pushLiveNotification({
      category: "Challenges",
      icon: "zap",
      title: "Live Test Alert: Ogun State Math Sprint!",
      body: "Bonus 2x XP window is active for the next 30 minutes.",
      meta: `Triggered from Notification Preferences • ${baseStudent.school}`,
      ctaLabel: "Open Arena",
      action: { type: "cbtBoard", challengeId: "ch-ogun-math" },
    });
  }, [baseStudent.school, pushLiveNotification]);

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
      } else if (act.type === "examPrep") {
        navigateToTab("home");
        setTimeout(() => setActiveExamModalId(act.examId), 120);
      } else if (act.type === "profile") {
        setProfileOpen(true);
      }
    },
    [dismissDynamicIsland, markNotificationRead, navigateToTab, notifications]
  );

  const value = useMemo<StudentPortalContextValue>(
    () => ({
      slug,
      student,
      academics,
      setAcademicsData: setAcademics,
      examStrength,
      subjectStrength,
      recordPracticeAnswer,
      cbtChallenges,
      cbtAttempts,
      selectedBoardChallengeId,
      setSelectedBoardChallengeId,
      enterChallenge,
      recordCbtAttemptResult,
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
      restoreSampleNotifications,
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
      expandedNotifId,
      setExpandedNotifId,
    }),
    [
      academics,
      activeCbtArenaChallengeId,
      activeChallengeSheetId,
      activeExamModalId,
      activePracticeLaunch,
      awardXp,
      cbtAttempts,
      cbtChallenges,
      clearReadNotifications,
      confettiTrigger,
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
      profileOpen,
      pushLiveNotification,
      recordCbtAttemptResult,
      recordPracticeAnswer,
      restoreSampleNotifications,
      schoolRanks,
      selectedBoardChallengeId,
      sendTestPushAlert,
      showFloatingXp,
      slug,
      student,
      subjectStrength,
      toggleExamChecklistItem,
      toggleNotificationPin,
      toggleNotificationPref,
      toggleNotificationRead,
      triggerConfetti,
      unreadCount,
    ]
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
