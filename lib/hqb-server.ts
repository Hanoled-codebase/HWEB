import crypto from "crypto";
import fs from "fs";
import path from "path";
import type { SanitizedQuestion } from "@/types/student-portal";

export interface InternalQuestionRecord {
  id: string;
  exam: string;
  subject: string;
  topic: string;
  year?: number;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  diagramUrl?: string;
}

export interface SignedQuestionAnswerEntry {
  id: string;
  correctIndex: number;
  explanation: string;
}

export interface SignedSessionPayload {
  v: 1;
  mode: "practice" | "cbt";
  jti: string;
  challengeId?: string;
  startedAt: number;
  expiresAt: number;
  durationSeconds?: number;
  answers: SignedQuestionAnswerEntry[];
}

interface RawHqbOption {
  label?: string;
  text?: string;
}

interface RawHqbQuestion {
  exam?: string;
  year?: number;
  subject?: string;
  paper_type?: string;
  topic?: string | null;
  question_text?: string;
  options?: RawHqbOption[] | null;
  has_diagram?: boolean;
  diagram_url?: string | null;
  correct_answer?: {
    label?: string;
    text?: string | null;
    explanation?: string | null;
  } | null;
}

const DIAGRAM_REFERENCE_REGEX =
  /\b(in the diagram|the diagram (?:above|below|shows|represents)|from the diagram|using the diagram|refer to the (?:diagram|figure|graph|chart|table)|the figure (?:above|below)|shown (?:above|below)|represented in the diagram|circuit (?:above|below)|map (?:above|below)|chart (?:above|below)|table (?:above|below))\b|\[see diagram/i;

export function isDiagramQuestion(raw: RawHqbQuestion): boolean {
  if (raw.has_diagram === true || Boolean(raw.diagram_url)) return true;
  const text = raw.question_text || "";
  return DIAGRAM_REFERENCE_REGEX.test(text);
}

export type HqbSourceTag = "hqb" | "local-hqb" | "fallback";

const HQB_BASE_URL = (
  process.env.HQB_BASE_URL || "https://hanoled-hqb.vercel.app"
).replace(/\/$/, "");
const HQB_TIMEOUT_MS = 3500;
const HQB_POOL_CACHE_TTL_MS = 30 * 60 * 1000;
const HQB_POOL_CACHE_MAX_KEYS = 100;

interface CachedHqbPool {
  items: RawHqbQuestion[];
  fetchedAt: number;
}

// Bounded in-Worker cache: cuts upstream Vercel HQB hits to <= 1 per 30 min per (slug, board)
const workerHqbPoolCache = new Map<string, CachedHqbPool>();

// Ephemeral fallback secret for dev/test when env secret is unset (never a hardcoded string)
let ephemeralProcessKey: Buffer | null = null;
function getSigningKey(): Buffer {
  const configured =
    process.env.STUDENT_PORTAL_SIGNING_SECRET ||
    process.env.SESSION_SECRET ||
    process.env.HCORE_JWT_SECRET;
  if (configured && configured.length >= 16) {
    return crypto.createHash("sha256").update(configured).digest();
  }
  if (!ephemeralProcessKey) {
    ephemeralProcessKey = crypto.randomBytes(32);
  }
  return ephemeralProcessKey;
}

// Replay prevention cache for single-use CBT Arena submissions (bounded with TTL sweep)
const consumedCbtJtis = new Map<string, number>();
const MAX_CONSUMED_JTIS = 2000;

export function markCbtSessionConsumed(jti: string, expiresAt: number): boolean {
  const now = Date.now();
  if (consumedCbtJtis.size >= MAX_CONSUMED_JTIS) {
    for (const [key, exp] of consumedCbtJtis.entries()) {
      if (exp <= now) consumedCbtJtis.delete(key);
    }
  }
  if (consumedCbtJtis.has(jti)) {
    return false;
  }
  consumedCbtJtis.set(jti, expiresAt + 60_000);
  return true;
}

const SUBJECT_TO_HQB_SLUGS: Record<string, readonly string[]> = {
  mathematics: ["mathematics"],
  physics: ["physics"],
  chemistry: ["chemistry"],
  biology: ["biology"],
  english: ["english", "english-language"],
  "english language": ["english", "english-language"],
  humanities: ["government", "literature-in-english", "civic-education"],
  economics: ["economics"],
  government: ["government"],
  literature: ["literature-in-english"],
  "literature in english": ["literature-in-english"],
  "literature-in-english": ["literature-in-english"],
  "civic education": ["civic-education"],
  "civic-education": ["civic-education"],
  geography: ["geography"],
  accounting: ["accounting"],
  commerce: ["commerce"],
  "agricultural science": ["agricultural-science"],
  "agricultural-science": ["agricultural-science"],
  "computer studies": ["computer-studies"],
  "computer-studies": ["computer-studies"],
  history: ["history"],
  insurance: ["insurance"],
  "current affairs": ["current-affairs"],
  "current-affairs": ["current-affairs"],
  crs: ["christian-religious-studies-crs"],
  "christian religious studies": ["christian-religious-studies-crs"],
  "christian-religious-studies-crs": ["christian-religious-studies-crs"],
  irs: ["islamic-religious-studies"],
  "islamic religious studies": ["islamic-religious-studies"],
  "islamic-religious-studies": ["islamic-religious-studies"],
};

const HQB_SLUG_DISPLAY_LABELS: Record<string, string> = {
  accounting: "Accounting",
  "agricultural-science": "Agricultural Science",
  biology: "Biology",
  chemistry: "Chemistry",
  "christian-religious-studies-crs": "Christian Religious Studies",
  "civic-education": "Civic Education",
  commerce: "Commerce",
  "computer-studies": "Computer Studies",
  "current-affairs": "Current Affairs",
  economics: "Economics",
  english: "English",
  geography: "Geography",
  government: "Government",
  history: "History",
  insurance: "Insurance",
  "islamic-religious-studies": "Islamic Religious Studies",
  "literature-in-english": "Literature in English",
  mathematics: "Mathematics",
  physics: "Physics",
};

const PRIORITY_SUBJECT_SLUGS = [
  "mathematics",
  "english",
  "physics",
  "chemistry",
  "biology",
  "economics",
  "government",
  "literature-in-english",
];

export function formatHqbSubjectLabel(slug: string): string {
  const clean = slug.trim().toLowerCase();
  if (HQB_SLUG_DISPLAY_LABELS[clean]) return HQB_SLUG_DISPLAY_LABELS[clean];
  return clean
    .split("-")
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
}

const workerHqbSubjectsCache = new Map<
  string,
  { items: Array<{ slug: string; label: string }>; fetchedAt: number }
>();

/**
 * Fetches live canonical subjects from HQB /subjects?exam=<board>, cached 30 min per board.
 */
export async function fetchHqbSubjects(
  board?: string,
): Promise<{ source: HqbSourceTag; subjects: Array<{ slug: string; label: string }> }> {
  const normalizedBoard = board && board !== "MIXED" ? board.toLowerCase() : "all";
  const now = Date.now();
  const cached = workerHqbSubjectsCache.get(normalizedBoard);
  if (cached && now - cached.fetchedAt < HQB_POOL_CACHE_TTL_MS) {
    return { source: "hqb", subjects: cached.items };
  }

  const sortSubjects = (slugs: string[]): Array<{ slug: string; label: string }> => {
    const unique = Array.from(new Set(slugs.map((s) => s.trim().toLowerCase()).filter(Boolean)));
    unique.sort((a, b) => {
      const ia = PRIORITY_SUBJECT_SLUGS.indexOf(a);
      const ib = PRIORITY_SUBJECT_SLUGS.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return formatHqbSubjectLabel(a).localeCompare(formatHqbSubjectLabel(b));
    });
    return unique.map((slug) => ({ slug, label: formatHqbSubjectLabel(slug) }));
  };

  if (process.env.VITEST !== "true") {
    try {
      const url =
        normalizedBoard === "all"
          ? `${HQB_BASE_URL}/subjects`
          : `${HQB_BASE_URL}/subjects?exam=${encodeURIComponent(normalizedBoard)}`;
      const res = await fetch(url, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(HQB_TIMEOUT_MS),
      });
      if (res.ok) {
        const data: unknown = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          const formatted = sortSubjects(data.map(String));
          workerHqbSubjectsCache.set(normalizedBoard, { items: formatted, fetchedAt: now });
          return { source: "hqb", subjects: formatted };
        }
      }
    } catch {
      // fall through to local HQB
    }
  }

  // Local HQB/parsed scan fallback
  try {
    const rootCandidates = [
      path.resolve(process.cwd(), "..", "HQB", "parsed"),
      path.resolve(process.cwd(), "HQB", "parsed"),
    ];
    const root = rootCandidates.find((dir) => fs.existsSync(dir));
    if (root) {
      const dirs = normalizedBoard === "all" ? ["waec", "neco", "jamb"] : [normalizedBoard];
      const slugs: string[] = [];
      for (const d of dirs) {
        const fullDir = path.join(root, d);
        if (!fs.existsSync(fullDir)) continue;
        for (const file of fs.readdirSync(fullDir)) {
          if (!file.endsWith(".json")) continue;
          const base = file
            .replace(/\.json$/i, "")
            .replace(/^(waec|neco|jamb)_/i, "")
            .replace(/_\d{4}$/, "");
          if (!base) continue;
          const slug = base.replace(/_/g, "-").toLowerCase();
          slugs.push(slug === "english-language" ? "english" : slug);
        }
      }
      if (slugs.length > 0) {
        const formatted = sortSubjects(slugs);
        workerHqbSubjectsCache.set(normalizedBoard, { items: formatted, fetchedAt: now });
        return { source: "local-hqb", subjects: formatted };
      }
    }
  } catch {
    // fall through to canonical catalog
  }

  return {
    source: "fallback",
    subjects: sortSubjects(Object.keys(HQB_SLUG_DISPLAY_LABELS)),
  };
}

const CURATED_FALLBACK_BANK: readonly InternalQuestionRecord[] = [
  {
    id: "fb-math-1",
    exam: "WAEC",
    subject: "Mathematics",
    topic: "Quadratic Equations",
    prompt: "Find the roots of the quadratic equation 2x² - 5x - 3 = 0.",
    options: ["x = 3 or x = -1/2", "x = -3 or x = 1/2", "x = 3 or x = 1/2", "x = -3 or x = -1/2"],
    correctIndex: 0,
    explanation: "Factorizing (2x + 1)(x - 3) = 0 gives x = -1/2 or x = 3.",
  },
  {
    id: "fb-math-2",
    exam: "JAMB",
    subject: "Mathematics",
    topic: "Logarithms",
    prompt: "If log₁₀(x - 2) = 2, what is the value of x?",
    options: ["22", "102", "98", "100"],
    correctIndex: 1,
    explanation: "Converting to index form: x - 2 = 10² = 100, so x = 102.",
  },
  {
    id: "fb-math-3",
    exam: "NECO",
    subject: "Mathematics",
    topic: "Trigonometry",
    prompt: "In a right-angled triangle, if sin θ = 3/5, find the value of tan θ.",
    options: ["4/5", "3/4", "4/3", "5/4"],
    correctIndex: 1,
    explanation: "Adjacent = √(5² - 3²) = 4, therefore tan θ = opposite/adjacent = 3/4.",
  },
  {
    id: "fb-math-4",
    exam: "WAEC",
    subject: "Mathematics",
    topic: "Probability",
    prompt: "A fair die is tossed once. What is the probability of obtaining a prime number?",
    options: ["1/6", "1/3", "1/2", "2/3"],
    correctIndex: 2,
    explanation: "Prime faces are {2, 3, 5}, which is 3 out of 6 outcomes = 1/2.",
  },
  {
    id: "fb-math-5",
    exam: "WAEC",
    subject: "Mathematics",
    topic: "Algebra",
    prompt: "Evaluate (101.5)² - (100.5)².",
    options: ["1", "2.02", "20.02", "202"],
    correctIndex: 3,
    explanation: "Using difference of two squares: (101.5 + 100.5)(101.5 - 100.5) = 202 × 1 = 202.",
  },
  {
    id: "fb-phys-1",
    exam: "WAEC",
    subject: "Physics",
    topic: "Mechanics",
    prompt: "A car starts from rest and accelerates uniformly at 4 m/s² for 5 s. Find the distance covered.",
    options: ["20 m", "40 m", "50 m", "100 m"],
    correctIndex: 2,
    explanation: "Using s = ut + ½at²: s = 0 + ½(4)(5²) = 2 × 25 = 50 m.",
  },
  {
    id: "fb-phys-2",
    exam: "JAMB",
    subject: "Physics",
    topic: "Electricity",
    prompt: "Three resistors of 2 Ω, 3 Ω, and 6 Ω are connected in parallel. What is their combined resistance?",
    options: ["11 Ω", "1 Ω", "2 Ω", "0.5 Ω"],
    correctIndex: 1,
    explanation: "1/R = 1/2 + 1/3 + 1/6 = 6/6 = 1, hence R = 1 Ω.",
  },
  {
    id: "fb-phys-3",
    exam: "NECO",
    subject: "Physics",
    topic: "Waves",
    prompt: "A wave has a frequency of 50 Hz and a wavelength of 4 m. Calculate its speed.",
    options: ["12.5 m/s", "54 m/s", "200 m/s", "400 m/s"],
    correctIndex: 2,
    explanation: "Wave velocity v = f × λ = 50 × 4 = 200 m/s.",
  },
  {
    id: "fb-phys-4",
    exam: "JAMB",
    subject: "Physics",
    topic: "Power",
    prompt: "What is the SI unit of electrical power?",
    options: ["Joule", "Watt", "Volt", "Ampere"],
    correctIndex: 1,
    explanation: "Electrical power is measured in Watts (1 W = 1 J/s).",
  },
  {
    id: "fb-chem-1",
    exam: "WAEC",
    subject: "Chemistry",
    topic: "Organic Chemistry",
    prompt: "Which of the following is the general molecular formula for Alkanes?",
    options: ["CₙH₂ₙ", "CₙH₂ₙ₊₂", "CₙH₂ₙ₋₂", "CₙH₂ₙ₊₁OH"],
    correctIndex: 1,
    explanation: "Alkanes are saturated hydrocarbons with general formula CₙH₂ₙ₊₂.",
  },
  {
    id: "fb-chem-2",
    exam: "JAMB",
    subject: "Chemistry",
    topic: "Acids & Bases",
    prompt: "A solution with a pH value of 2 is described as ____.",
    options: ["strongly alkaline", "weakly acidic", "neutral", "strongly acidic"],
    correctIndex: 3,
    explanation: "pH values from 1 to 3 indicate a strongly acidic solution.",
  },
  {
    id: "fb-chem-3",
    exam: "NECO",
    subject: "Chemistry",
    topic: "Atomic Structure",
    prompt: "An element has an atomic number of 11. What is its electronic configuration?",
    options: ["2, 8, 1", "2, 8, 2", "2, 7, 2", "2, 9"],
    correctIndex: 0,
    explanation: "Sodium (Z = 11) fills shells as K=2, L=8, M=1.",
  },
  {
    id: "fb-chem-4",
    exam: "WAEC",
    subject: "Chemistry",
    topic: "Gas Laws",
    prompt: "Which gas law states that volume is inversely proportional to pressure at constant temperature?",
    options: ["Charles's Law", "Boyle's Law", "Avogadro's Law", "Dalton's Law"],
    correctIndex: 1,
    explanation: "Boyle's Law states P₁V₁ = P₂V₂ at constant temperature.",
  },
  {
    id: "fb-bio-1",
    exam: "WAEC",
    subject: "Biology",
    topic: "Cell Biology",
    prompt: "Which organelle is known as the powerhouse of the cell because it generates ATP?",
    options: ["Ribosome", "Chloroplast", "Mitochondrion", "Golgi body"],
    correctIndex: 2,
    explanation: "Mitochondria perform cellular respiration to produce ATP.",
  },
  {
    id: "fb-bio-2",
    exam: "JAMB",
    subject: "Biology",
    topic: "Physiology",
    prompt: "Which blood group is known as the universal donor?",
    options: ["Group A", "Group B", "Group AB", "Group O"],
    correctIndex: 3,
    explanation: "Group O red blood cells lack A and B surface antigens.",
  },
  {
    id: "fb-bio-3",
    exam: "NECO",
    subject: "Biology",
    topic: "Genetics",
    prompt: "The observable physical traits of an organism are referred to as its ____.",
    options: ["genotype", "phenotype", "allele", "chromosome"],
    correctIndex: 1,
    explanation: "Phenotype is the physical expression of an organism's genes.",
  },
  {
    id: "fb-eng-1",
    exam: "WAEC",
    subject: "English",
    topic: "Lexis & Structure",
    prompt: "Choose the option nearest in meaning: The principal was ADAMANT about the new rule.",
    options: ["flexible", "unyielding", "confused", "excited"],
    correctIndex: 1,
    explanation: "\"Adamant\" means refusing to be persuaded — synonymous with \"unyielding\".",
  },
  {
    id: "fb-eng-2",
    exam: "JAMB",
    subject: "English",
    topic: "Concord",
    prompt: "Neither the teacher nor the students ____ present at assembly.",
    options: ["was", "is", "were", "has been"],
    correctIndex: 2,
    explanation: "With \"neither...nor\", the verb agrees with the nearer subject (\"students\", plural).",
  },
  {
    id: "fb-eng-3",
    exam: "NECO",
    subject: "English",
    topic: "Idioms",
    prompt: "To \"burn the midnight oil\" means to ____.",
    options: ["waste fuel", "study late into the night", "cook dinner", "attend a party"],
    correctIndex: 1,
    explanation: "\"Burn the midnight oil\" is an idiom meaning to study or work late at night.",
  },
  {
    id: "fb-hum-1",
    exam: "WAEC",
    subject: "Humanities",
    topic: "Government",
    prompt: "In which year did Nigeria become a Republic?",
    options: ["1960", "1963", "1966", "1979"],
    correctIndex: 1,
    explanation: "Nigeria attained Republican status on October 1, 1963.",
  },
  {
    id: "fb-hum-2",
    exam: "JAMB",
    subject: "Humanities",
    topic: "Literature",
    prompt: "Who authored the classic Nigerian novel \"Things Fall Apart\"?",
    options: ["Wole Soyinka", "Chinua Achebe", "Chimamanda Adichie", "Cyprian Ekwensi"],
    correctIndex: 1,
    explanation: "Chinua Achebe published \"Things Fall Apart\" in 1958.",
  },
];

function shuffleInPlace<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

function normalizeRawHqbQuestion(
  raw: RawHqbQuestion,
  displaySubject: string,
  indexHint: number,
  excludeDiagrams = true,
): InternalQuestionRecord | null {
  if (excludeDiagrams && isDiagramQuestion(raw)) return null;
  const prompt = (raw.question_text || "")
    .replace(/\[see diagram\/table at source url\]/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  if (prompt.length < 10) return null;
  if (raw.paper_type && raw.paper_type !== "objective") return null;
  if (!Array.isArray(raw.options) || raw.options.length < 4) return null;

  const targetLabel = (raw.correct_answer?.label || "").trim().toUpperCase();
  if (!targetLabel) return null;

  const cleanOptions: Array<{ label: string; text: string }> = [];
  for (let i = 0; i < raw.options.length; i++) {
    const opt = raw.options[i];
    const label = (opt?.label || "").trim().toUpperCase();
    const text = (opt?.text || "").replace(/\s+/g, " ").trim();
    if (label && text) {
      cleanOptions.push({ label, text });
    }
  }
  if (cleanOptions.length < 4) return null;

  const correctEntry = cleanOptions.find((o) => o.label === targetLabel);
  if (!correctEntry) return null;

  // Keep 4 crisp A-D options (always retaining the correct option + 3 distractors)
  let selectedFour = cleanOptions;
  if (cleanOptions.length > 4) {
    const distractors = cleanOptions.filter((o) => o.label !== targetLabel).slice(0, 3);
    selectedFour = [correctEntry, ...distractors];
    shuffleInPlace(selectedFour);
  }

  const correctIndex = selectedFour.findIndex((o) => o.label === targetLabel);
  if (correctIndex < 0) return null;

  const explanation =
    raw.correct_answer?.explanation?.trim() ||
    `The correct option is ${String.fromCharCode(65 + correctIndex)} (${correctEntry.text}).`;

  const hash = crypto
    .createHash("sha256")
    .update(`${raw.exam || "waec"}|${raw.subject || displaySubject}|${prompt}`)
    .digest("hex")
    .slice(0, 12);

  const diagramUrl =
    typeof raw.diagram_url === "string" && /^https:\/\//i.test(raw.diagram_url.trim())
      ? raw.diagram_url.trim()
      : undefined;

  return {
    id: `hqb-${hash}-${indexHint}`,
    exam: (raw.exam || "WAEC").toUpperCase(),
    subject: displaySubject,
    topic: raw.topic?.trim() || (raw.year ? `${(raw.exam || "HQB").toUpperCase()} ${raw.year}` : "Past Question"),
    year: typeof raw.year === "number" ? raw.year : undefined,
    prompt,
    options: selectedFour.map((o) => o.text),
    correctIndex,
    explanation,
    ...(diagramUrl ? { diagramUrl } : {}),
  };
}

function deduplicateAndPick(
  records: InternalQuestionRecord[],
  count: number
): InternalQuestionRecord[] {
  const seenPrompts = new Set<string>();
  const unique: InternalQuestionRecord[] = [];
  for (let i = 0; i < records.length; i++) {
    const rec = records[i];
    const key = rec.prompt.toLowerCase();
    if (seenPrompts.has(key)) continue;
    seenPrompts.add(key);
    unique.push(rec);
  }
  shuffleInPlace(unique);
  return unique.slice(0, count);
}

async function fetchFromRemoteHqb(
  slug: string,
  board: string | undefined,
  limit: number
): Promise<RawHqbQuestion[]> {
  const poolLimit = Math.max(limit, 60);
  const cacheKey = `${slug}|${board?.toLowerCase() ?? "all"}`;
  const now = Date.now();
  const inMemory = workerHqbPoolCache.get(cacheKey);
  if (inMemory && now - inMemory.fetchedAt < HQB_POOL_CACHE_TTL_MS) {
    return inMemory.items;
  }

  const params = new URLSearchParams({
    subject: slug,
    limit: String(poolLimit),
    exclude_diagrams: "true",
  });
  if (board) {
    params.set("exam", board.toLowerCase());
  }

  const url = `${HQB_BASE_URL}/questions?${params.toString()}`;

  // Cloudflare Edge Cache API when running inside a Worker isolate (no-op in Node/Vitest)
  let cfCache: Cache | null = null;
  const cacheRequest = new Request(url, { method: "GET" });
  try {
    const cfCaches = (globalThis as unknown as { caches?: { default?: Cache } }).caches;
    if (cfCaches?.default) {
      cfCache = cfCaches.default;
      const edgeHit = await cfCache.match(cacheRequest);
      if (edgeHit && edgeHit.ok) {
        const edgeData: unknown = await edgeHit.json();
        const edgeList = Array.isArray(edgeData)
          ? (edgeData as RawHqbQuestion[])
          : edgeData && typeof edgeData === "object" && "questions" in edgeData && Array.isArray((edgeData as { questions: unknown }).questions)
            ? (edgeData as { questions: RawHqbQuestion[] }).questions
            : [];
        if (edgeList.length > 0) {
          if (workerHqbPoolCache.size >= HQB_POOL_CACHE_MAX_KEYS) {
            const oldest = workerHqbPoolCache.keys().next().value;
            if (oldest) workerHqbPoolCache.delete(oldest);
          }
          workerHqbPoolCache.set(cacheKey, { items: edgeList, fetchedAt: now });
          return edgeList;
        }
      }
    }
  } catch {
    cfCache = null;
  }

  const res = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(HQB_TIMEOUT_MS),
  });

  if (!res.ok) return [];
  const clonedForEdge = cfCache ? res.clone() : null;
  const data: unknown = await res.json();
  const list = Array.isArray(data)
    ? (data as RawHqbQuestion[])
    : data && typeof data === "object" && "questions" in data && Array.isArray((data as { questions: unknown }).questions)
      ? (data as { questions: RawHqbQuestion[] }).questions
      : [];

  if (list.length > 0) {
    if (workerHqbPoolCache.size >= HQB_POOL_CACHE_MAX_KEYS) {
      const oldest = workerHqbPoolCache.keys().next().value;
      if (oldest) workerHqbPoolCache.delete(oldest);
    }
    workerHqbPoolCache.set(cacheKey, { items: list, fetchedAt: now });

    if (cfCache && clonedForEdge) {
      try {
        const cacheable = new Response(clonedForEdge.body, {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "public, max-age=1800, s-maxage=3600",
          },
        });
        await cfCache.put(cacheRequest, cacheable);
      } catch {
        // Non-blocking edge cache write failure
      }
    }
  }
  return list;
}

function loadFromLocalHqbDisk(
  slugs: readonly string[],
  board: string | undefined
): RawHqbQuestion[] {
  const rootCandidates = [
    path.resolve(process.cwd(), "..", "HQB", "parsed"),
    path.resolve(process.cwd(), "HQB", "parsed"),
  ];
  const root = rootCandidates.find((dir) => fs.existsSync(dir));
  if (!root) return [];

  const boardDirs = board
    ? [board.toLowerCase(), "waec", "jamb", "neco"]
    : ["waec", "jamb", "neco"];
  const seenDirs = new Set<string>();
  const collected: RawHqbQuestion[] = [];
  const slugSet = new Set(slugs);

  for (let b = 0; b < boardDirs.length; b++) {
    const dirName = boardDirs[b];
    if (seenDirs.has(dirName)) continue;
    seenDirs.add(dirName);

    const fullDir = path.join(root, dirName);
    if (!fs.existsSync(fullDir)) continue;

    let files: string[] = [];
    try {
      files = fs.readdirSync(fullDir);
    } catch {
      continue;
    }

    for (let f = 0; f < files.length; f++) {
      const fileName = files[f];
      if (!fileName.endsWith(".json")) continue;
      const matchesSlug = Array.from(slugSet).some((s) =>
        fileName.toLowerCase().includes(s)
      );
      if (!matchesSlug) continue;

      try {
        const parsed: unknown = JSON.parse(
          fs.readFileSync(path.join(fullDir, fileName), "utf8")
        );
        if (Array.isArray(parsed)) {
          for (let j = 0; j < parsed.length; j++) {
            collected.push(parsed[j] as RawHqbQuestion);
          }
        }
      } catch {
        // Skip malformed file
      }
      if (collected.length >= 120) return collected;
    }
  }
  return collected;
}

/**
 * Fetches live questions from HQB (remote Vercel HQB -> local HQB/parsed -> curated fallback).
 * Returns internal records ONLY for server-side signing; callers MUST strip answer keys before HTTP response.
 */
export interface HqbQuestionSetResult {
  source: HqbSourceTag;
  records: InternalQuestionRecord[];
  yearNotAvailable?: boolean;
  availableYears?: number[];
}

export async function fetchHqbQuestionSet(params: {
  subject: string;
  board?: string;
  year?: number;
  count: number;
  skipRemote?: boolean;
  excludeDiagrams?: boolean;
}): Promise<HqbQuestionSetResult> {
  const {
    subject,
    board,
    year,
    count,
    skipRemote = false,
    excludeDiagrams = true,
  } = params;
  const slugs = SUBJECT_TO_HQB_SLUGS[subject.toLowerCase()] ?? [
    subject.toLowerCase(),
  ];

  // Year-specific path: never silently substitute another year or curated fallback.
  if (typeof year === "number" && Number.isInteger(year)) {
    const collectYears = (rows: RawHqbQuestion[]): number[] => {
      const years = new Set<number>();
      for (let i = 0; i < rows.length; i++) {
        const y = Number(rows[i]?.year);
        if (Number.isInteger(y) && y >= 1980 && y <= 2030) years.add(y);
      }
      return Array.from(years).sort((a, b) => b - a);
    };

    const normalizeForYear = (rows: RawHqbQuestion[]): InternalQuestionRecord[] => {
      const out: InternalQuestionRecord[] = [];
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        if (Number(r?.year) !== year) continue;
        if (board && r?.exam && String(r.exam).toUpperCase() !== board.toUpperCase()) continue;
        // Include diagram questions ONLY when they have a valid https:// diagram_url
        const allowDiagram = !excludeDiagrams && Boolean(r?.diagram_url && String(r.diagram_url).startsWith("https://"));
        const item = normalizeRawHqbQuestion(r, subject, i, !allowDiagram);
        if (item) out.push(item);
      }
      return out;
    };

    if (!skipRemote && process.env.VITEST !== "true") {
      try {
        const limitPerSlug = Math.max(50, count * 3);
        const settled = await Promise.allSettled(
          slugs.map((slug) => fetchFromRemoteHqb(slug, board, limitPerSlug)),
        );
        const remoteRaw: RawHqbQuestion[] = [];
        for (let i = 0; i < settled.length; i++) {
          const res = settled[i];
          if (res.status === "fulfilled") {
            for (let j = 0; j < res.value.length; j++) remoteRaw.push(res.value[j]);
          }
        }
        if (remoteRaw.length > 0) {
          const exact = deduplicateAndPick(normalizeForYear(remoteRaw), count);
          if (exact.length > 0) {
            return { source: "hqb", records: exact };
          }
          return {
            source: "hqb",
            records: [],
            yearNotAvailable: true,
            availableYears: collectYears(remoteRaw),
          };
        }
      } catch {
        // Fall through to local HQB
      }
    }

    const localRaw = loadFromLocalHqbDisk(slugs, board);
    const exactLocal = deduplicateAndPick(normalizeForYear(localRaw), count);
    if (exactLocal.length > 0) {
      return { source: "local-hqb", records: exactLocal };
    }
    return {
      source: "local-hqb",
      records: [],
      yearNotAvailable: true,
      availableYears: collectYears(localRaw),
    };
  }

  // 1. Live remote HQB (parallel slug fetches with a single bounded timeout — Rule 8)
  if (!skipRemote && process.env.VITEST !== "true") {
    try {
      const limitPerSlug = Math.max(40, count * 4);
      const settled = await Promise.allSettled(
        slugs.map((slug) => fetchFromRemoteHqb(slug, board, limitPerSlug))
      );
      const remoteRaw: RawHqbQuestion[] = [];
      for (let i = 0; i < settled.length; i++) {
        const res = settled[i];
        if (res.status === "fulfilled") {
          for (let j = 0; j < res.value.length; j++) {
            remoteRaw.push(res.value[j]);
          }
        }
      }

      if (remoteRaw.length < count && board) {
        const broadSettled = await Promise.allSettled(
          slugs.map((slug) => fetchFromRemoteHqb(slug, undefined, limitPerSlug))
        );
        for (let i = 0; i < broadSettled.length; i++) {
          const res = broadSettled[i];
          if (res.status === "fulfilled") {
            for (let j = 0; j < res.value.length; j++) {
              remoteRaw.push(res.value[j]);
            }
          }
        }
      }

      const normalized: InternalQuestionRecord[] = [];
      for (let i = 0; i < remoteRaw.length; i++) {
        const item = normalizeRawHqbQuestion(remoteRaw[i], subject, i, excludeDiagrams);
        if (item) normalized.push(item);
      }

      const picked = deduplicateAndPick(normalized, count);
      if (picked.length >= count) {
        return { source: "hqb", records: picked };
      }
    } catch {
      // Fall through to local HQB
    }
  }

  // 2. Local HQB parsed directory (monorepo/offline fallback)
  try {
    const localRaw = loadFromLocalHqbDisk(slugs, board);
    const normalized: InternalQuestionRecord[] = [];
    for (let i = 0; i < localRaw.length; i++) {
      const item = normalizeRawHqbQuestion(localRaw[i], subject, i, excludeDiagrams);
      if (item) normalized.push(item);
    }
    const picked = deduplicateAndPick(normalized, count);
    if (picked.length >= Math.min(count, 10) || picked.length > 0) {
      return { source: "local-hqb", records: picked };
    }
  } catch {
    // Fall through to curated fallback
  }

  // 3. Curated offline fallback
  const subjectPool = CURATED_FALLBACK_BANK.filter(
    (q) => q.subject.toLowerCase() === subject.toLowerCase()
  );
  const supplemental = CURATED_FALLBACK_BANK.filter(
    (q) => q.subject.toLowerCase() !== subject.toLowerCase()
  );
  const combined = [...subjectPool, ...supplemental].map((q) => ({ ...q }));
  return { source: "fallback", records: deduplicateAndPick(combined, count) };
}

/**
 * Pillar 2.1 Zero-Trust DTO Projection: strips answer key & explanation before leaving server.
 */
export function stripAnswerKeys(
  records: readonly InternalQuestionRecord[]
): SanitizedQuestion[] {
  return records.map((r) => ({
    id: r.id,
    exam: r.exam,
    subject: r.subject,
    topic: r.topic,
    year: r.year,
    prompt: r.prompt,
    options: [...r.options],
    ...(r.diagramUrl ? { diagramUrl: r.diagramUrl } : {}),
  }));
}

export function signSessionPayload(payload: SignedSessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningKey())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SignedSessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSigningKey())
    .update(encoded)
    .digest("base64url");

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SignedSessionPayload;
    if (
      parsed.v !== 1 ||
      (parsed.mode !== "practice" && parsed.mode !== "cbt") ||
      !Array.isArray(parsed.answers)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function buildSignedPracticeSession(records: readonly InternalQuestionRecord[]): {
  sessionToken: string;
  questions: SanitizedQuestion[];
} {
  const now = Date.now();
  const payload: SignedSessionPayload = {
    v: 1,
    mode: "practice",
    jti: crypto.randomUUID(),
    startedAt: now,
    expiresAt: now + 30 * 60 * 1000, // 30m practice window
    answers: records.map((r) => ({
      id: r.id,
      correctIndex: r.correctIndex,
      explanation: r.explanation,
    })),
  };

  return {
    sessionToken: signSessionPayload(payload),
    questions: stripAnswerKeys(records),
  };
}

export function buildSignedCbtSession(
  challengeId: string,
  records: readonly InternalQuestionRecord[],
  durationSeconds = 45
): {
  sessionToken: string;
  serverStartedAt: number;
  durationSeconds: number;
  questions: SanitizedQuestion[];
} {
  const now = Date.now();
  const payload: SignedSessionPayload = {
    v: 1,
    mode: "cbt",
    jti: crypto.randomUUID(),
    challengeId,
    startedAt: now,
    durationSeconds,
    expiresAt: now + (durationSeconds + 15) * 1000, // 45s round + 15s network grace window
    answers: records.map((r) => ({
      id: r.id,
      correctIndex: r.correctIndex,
      explanation: r.explanation,
    })),
  };

  return {
    sessionToken: signSessionPayload(payload),
    serverStartedAt: now,
    durationSeconds,
    questions: stripAnswerKeys(records),
  };
}
