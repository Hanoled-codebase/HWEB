// Titles people put in front of their name on Nigerian school accounts.
const TITLES = new Set([
  "mr", "mrs", "ms", "miss", "mx", "dr", "prof", "engr", "arc", "pharm", "barr", "hon",
  "chief", "alhaji", "alhaja", "mallam", "mal", "rev", "pastor", "evang", "deacon", "deaconess",
  "bishop", "sir", "madam", "sister", "brother",
]);

// Generic role or placeholder labels that should never appear in a personal greeting
// (e.g. "Welcome back, School" or "Welcome back, Admin").
const ROLE_LABELS = new Set([
  "school", "admin", "administrator", "owner", "proprietor", "principal",
  "staff", "teacher", "bursar", "accountant", "librarian", "hod", "head",
  "student", "parent", "user", "superadmin", "super", "management", "office",
]);

const isTitle = (word: string) => TITLES.has(word.replace(/\.$/, "").toLowerCase());
const isRoleLabel = (word: string) => ROLE_LABELS.has(word.replace(/[^a-z0-9]/gi, "").toLowerCase());

/**
 * The name to greet someone by. A plain name gives the first name ("Ngozi Obi"
 * -> "Ngozi"); a titled one keeps the title with the surname ("Dr Amaka Eze"
 * -> "Dr Eze", "Mrs Ngozi Obi" -> "Mrs Obi"), never a bare "Dr".
 * Returns "" when the stored name is only a generic role label ("School Admin").
 */
export function greetingName(fullName: string | null | undefined): string {
  const words = (fullName ?? "").trim().split(/\s+/).filter(Boolean);
  if (!words.length || words.every(isRoleLabel)) return "";
  const titles: string[] = [];
  while (words.length > 1 && isTitle(words[0])) titles.push(words.shift()!);
  if (!titles.length) return words[0] ?? "";
  return [...titles, words[words.length - 1]].join(" ");
}
