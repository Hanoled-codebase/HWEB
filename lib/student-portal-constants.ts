import type {
  ExamBoard,
  ExamStrengthStat,
  NotificationCategory,
  NotificationPreferences,
  PortalIconName,
  PracticeSubject,
  SubjectStrengthStat,
  SyllabusTopic,
} from "@/types/student-portal";

export const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  examCountdowns: true,
  newScores: true,
  cbtAlerts: true,
  streakNudges: true,
  schoolNotices: true,
  quietHours: false,
};

export const NOTIFICATION_CATEGORY_STYLES: Record<
  NotificationCategory,
  { bg: string; bar: string; iconBg: string }
> = {
  Exams: { bg: "bg-[#F5C518]", bar: "bg-[#F5C518]", iconBg: "bg-[#F5C518]/35" },
  Results: { bg: "bg-[#86EFAC]", bar: "bg-[#22C55E]", iconBg: "bg-[#86EFAC]/45" },
  Challenges: { bg: "bg-[#C4B5FD]", bar: "bg-[#8B5CF6]", iconBg: "bg-[#C4B5FD]/50" },
  School: { bg: "bg-[#BAE6FD]", bar: "bg-[#0284C7]", iconBg: "bg-[#BAE6FD]/55" },
};

export const SUBJECT_VISUAL_META: Record<
  PracticeSubject,
  { icon: PortalIconName; colorHex: string }
> = {
  Mathematics: { icon: "calculator", colorHex: "#F5C518" },
  Physics: { icon: "atom", colorHex: "#60A5FA" },
  Chemistry: { icon: "flask-conical", colorHex: "#A78BFA" },
  Biology: { icon: "dna", colorHex: "#4ADE80" },
  English: { icon: "book-open", colorHex: "#F472B6" },
};

export const BOARD_BAR_CLASSES: Record<ExamBoard, string> = {
  WAEC: "bg-[#F5C518]",
  NECO: "bg-[#C4B5FD]",
  JAMB: "bg-[#86EFAC]",
};

export const EMPTY_EXAM_STRENGTH: Record<ExamBoard, ExamStrengthStat> = {
  WAEC: { readiness: 0, attempted: 0, correct: 0, barClass: BOARD_BAR_CLASSES.WAEC },
  NECO: { readiness: 0, attempted: 0, correct: 0, barClass: BOARD_BAR_CLASSES.NECO },
  JAMB: { readiness: 0, attempted: 0, correct: 0, barClass: BOARD_BAR_CLASSES.JAMB },
};

export const EMPTY_SUBJECT_STRENGTH: Record<PracticeSubject, SubjectStrengthStat> = {
  Mathematics: { attempted: 0, correct: 0, topics: 0, mcqs: 0, ...SUBJECT_VISUAL_META.Mathematics },
  Physics: { attempted: 0, correct: 0, topics: 0, mcqs: 0, ...SUBJECT_VISUAL_META.Physics },
  Chemistry: { attempted: 0, correct: 0, topics: 0, mcqs: 0, ...SUBJECT_VISUAL_META.Chemistry },
  Biology: { attempted: 0, correct: 0, topics: 0, mcqs: 0, ...SUBJECT_VISUAL_META.Biology },
  English: { attempted: 0, correct: 0, topics: 0, mcqs: 0, ...SUBJECT_VISUAL_META.English },
};

export const MULTIPLAYER_SUBJECT_OPTIONS: readonly string[] = [
  "Mathematics",
  "English",
  "Physics",
  "Chemistry",
  "Biology",
  "Economics",
  "Government",
  "Literature",
  "Civic Education",
  "Geography",
  "Accounting",
  "Commerce",
  "Agricultural Science",
  "Computer Studies",
  "CRS",
  "IRS",
];

/**
 * Standard WAEC/NECO/JAMB syllabus topic catalog used for Practice launching when a
 * school has not uploaded custom SchemeOfWork rows for a subject yet.
 * Completion (`done`) starts false and reflects real practice progress.
 */
export const STANDARD_SYLLABUS_TOPICS: Record<PracticeSubject, readonly SyllabusTopic[]> = {
  Mathematics: [
    { id: "std-m1", name: "Quadratic Equations & Inequalities", duration: "WAEC / JAMB Objective", done: false },
    { id: "std-m2", name: "Indices, Surds & Logarithms", duration: "WAEC / NECO Objective", done: false },
    { id: "std-m3", name: "Trigonometry & Circle Geometry", duration: "WAEC / JAMB Objective", done: false },
    { id: "std-m4", name: "Probability & Statistics", duration: "WAEC / NECO Objective", done: false },
  ],
  Physics: [
    { id: "std-p1", name: "Kinematics & Laws of Motion", duration: "WAEC / JAMB Objective", done: false },
    { id: "std-p2", name: "Electricity, Circuits & Magnetism", duration: "WAEC / NECO Objective", done: false },
    { id: "std-p3", name: "Waves, Optics & Sound", duration: "WAEC / JAMB Objective", done: false },
    { id: "std-p4", name: "Work, Energy, Power & Fields", duration: "WAEC / NECO Objective", done: false },
  ],
  Chemistry: [
    { id: "std-c1", name: "Atomic Structure & Periodic Table", duration: "WAEC / JAMB Objective", done: false },
    { id: "std-c2", name: "Stoichiometry & Gas Laws", duration: "WAEC / NECO Objective", done: false },
    { id: "std-c3", name: "Acids, Bases, Salts & pH", duration: "WAEC / JAMB Objective", done: false },
    { id: "std-c4", name: "Organic Chemistry & Hydrocarbons", duration: "WAEC / NECO Objective", done: false },
  ],
  Biology: [
    { id: "std-b1", name: "Cell Structure & Organization", duration: "WAEC / JAMB Objective", done: false },
    { id: "std-b2", name: "Genetics, Heredity & Variation", duration: "WAEC / NECO Objective", done: false },
    { id: "std-b3", name: "Human Physiology & Transport", duration: "WAEC / JAMB Objective", done: false },
    { id: "std-b4", name: "Ecology & Ecosystems", duration: "WAEC / NECO Objective", done: false },
  ],
  English: [
    { id: "std-e1", name: "Lexis, Synonyms & Antonyms", duration: "WAEC / JAMB Objective", done: false },
    { id: "std-e2", name: "Concord & Sentence Structure", duration: "WAEC / NECO Objective", done: false },
    { id: "std-e3", name: "Idioms & Figurative Expressions", duration: "WAEC / JAMB Objective", done: false },
    { id: "std-e4", name: "Oral English & Stress Patterns", duration: "WAEC / NECO Objective", done: false },
  ],
};
