import type {
  ExamBoard,
  ExamStrengthStat,
  HqbSubjectOption,
  NotificationCategory,
  NotificationPreferences,
  PortalIconName,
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
  string,
  { icon: PortalIconName; colorHex: string }
> = {
  Mathematics: { icon: "calculator", colorHex: "#F5C518" },
  Physics: { icon: "atom", colorHex: "#60A5FA" },
  Chemistry: { icon: "flask-conical", colorHex: "#A78BFA" },
  Biology: { icon: "dna", colorHex: "#4ADE80" },
  English: { icon: "book-open", colorHex: "#F472B6" },
  Economics: { icon: "trending-up", colorHex: "#F59E0B" },
  Government: { icon: "shield-check", colorHex: "#8B5CF6" },
  "Literature in English": { icon: "book-open", colorHex: "#EC4899" },
  "Civic Education": { icon: "users", colorHex: "#06B6D4" },
  Geography: { icon: "compass", colorHex: "#10B981" },
  Accounting: { icon: "calculator", colorHex: "#F5C518" },
  Commerce: { icon: "receipt", colorHex: "#FB923C" },
  "Agricultural Science": { icon: "dna", colorHex: "#22C55E" },
  "Computer Studies": { icon: "cpu", colorHex: "#3B82F6" },
  History: { icon: "library", colorHex: "#A855F7" },
  Insurance: { icon: "shield-check", colorHex: "#0EA5E9" },
  "Current Affairs": { icon: "megaphone", colorHex: "#F43F5E" },
  "Christian Religious Studies": { icon: "book-open", colorHex: "#8B5CF6" },
  "Islamic Religious Studies": { icon: "book-open", colorHex: "#14B8A6" },
};

const FALLBACK_SUBJECT_COLORS = ["#F5C518", "#60A5FA", "#A78BFA", "#4ADE80", "#F472B6"] as const;

export function getSubjectVisualMeta(subject: string): {
  icon: PortalIconName;
  colorHex: string;
} {
  if (SUBJECT_VISUAL_META[subject]) return SUBJECT_VISUAL_META[subject];
  const lower = subject.toLowerCase();
  if (lower.includes("math") || lower.includes("account")) {
    return { icon: "calculator", colorHex: "#F5C518" };
  }
  if (lower.includes("phys")) return { icon: "atom", colorHex: "#60A5FA" };
  if (lower.includes("chem")) return { icon: "flask-conical", colorHex: "#A78BFA" };
  if (lower.includes("bio") || lower.includes("agric")) {
    return { icon: "dna", colorHex: "#4ADE80" };
  }
  if (lower.includes("comp")) return { icon: "cpu", colorHex: "#3B82F6" };
  let hash = 0;
  for (let i = 0; i < subject.length; i += 1) {
    hash = (hash * 31 + subject.charCodeAt(i)) >>> 0;
  }
  return {
    icon: "book-open",
    colorHex: FALLBACK_SUBJECT_COLORS[hash % FALLBACK_SUBJECT_COLORS.length],
  };
}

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

export const EMPTY_SUBJECT_STRENGTH: Record<string, SubjectStrengthStat> = {
  Mathematics: { attempted: 0, correct: 0, topics: 0, mcqs: 0, ...SUBJECT_VISUAL_META.Mathematics },
  English: { attempted: 0, correct: 0, topics: 0, mcqs: 0, ...SUBJECT_VISUAL_META.English },
  Physics: { attempted: 0, correct: 0, topics: 0, mcqs: 0, ...SUBJECT_VISUAL_META.Physics },
  Chemistry: { attempted: 0, correct: 0, topics: 0, mcqs: 0, ...SUBJECT_VISUAL_META.Chemistry },
  Biology: { attempted: 0, correct: 0, topics: 0, mcqs: 0, ...SUBJECT_VISUAL_META.Biology },
};

/**
 * Canonical 19-subject HQB catalog fallback (mirrors HQB /subjects 1-to-1).
 * Runtime UI fetches live subjects per board from /api/student-portal/hqb/subjects.
 */
export const CANONICAL_HQB_SUBJECTS: readonly HqbSubjectOption[] = [
  { slug: "mathematics", label: "Mathematics" },
  { slug: "english", label: "English" },
  { slug: "physics", label: "Physics" },
  { slug: "chemistry", label: "Chemistry" },
  { slug: "biology", label: "Biology" },
  { slug: "economics", label: "Economics" },
  { slug: "government", label: "Government" },
  { slug: "literature-in-english", label: "Literature in English" },
  { slug: "civic-education", label: "Civic Education" },
  { slug: "geography", label: "Geography" },
  { slug: "accounting", label: "Accounting" },
  { slug: "commerce", label: "Commerce" },
  { slug: "agricultural-science", label: "Agricultural Science" },
  { slug: "computer-studies", label: "Computer Studies" },
  { slug: "history", label: "History" },
  { slug: "insurance", label: "Insurance" },
  { slug: "current-affairs", label: "Current Affairs" },
  { slug: "christian-religious-studies-crs", label: "Christian Religious Studies" },
  { slug: "islamic-religious-studies", label: "Islamic Religious Studies" },
];

export const MULTIPLAYER_SUBJECT_OPTIONS: readonly string[] =
  CANONICAL_HQB_SUBJECTS.map((s) => s.label);

export const STANDARD_SYLLABUS_TOPICS: Record<string, readonly SyllabusTopic[]> = {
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

export function getDefaultTopicsForSubject(subject: string): SyllabusTopic[] {
  const existing = STANDARD_SYLLABUS_TOPICS[subject];
  if (existing) return existing.map((t) => ({ ...t }));
  return [
    { id: `hqb-${subject}-1`, name: `${subject} Core Principles & Past Questions`, duration: "HQB Live Objective", done: false },
    { id: `hqb-${subject}-2`, name: `${subject} Rapid Revision Set`, duration: "HQB Live Objective", done: false },
  ];
}
