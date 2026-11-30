"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Bus,
  Building,
  Building2,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Clock,
  CreditCard,
  DollarSign,
  FileText,
  GraduationCap,
  Heart,
  HelpCircle,
  Library,
  LifeBuoy,
  Plus,
  Receipt,
  ScrollText,
  Settings,
  Stethoscope,
  Table2,
  Ticket,
  ToggleLeft,
  Palette,
  UserCog,
  UserPlus,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useSchoolNavItems } from "@/hooks/useSchoolNavItems";
import { cn } from "@/lib/utils";
import { RoleOnboardingCard, type OnboardingStep } from "@/components/dashboard/shared";

/**
 * Desktop overview for owners and admins (md and up): welcome banner, pending-invites alert,
 * key numbers, school profile + finance snapshot, and a launcher for everything the sidebar
 * leaves out. Numbers that need a request (invites, attendance, debt) are fetched here and
 * shown as "—" or hidden when there is nothing real to show; nothing is placeholder data.
 */

type OverviewStat = {
  key: string;
  title: string;
  value: string | number;
  icon: LucideIcon;
  href?: string;
  actionLabel?: string;
};

const KNOWN_ACRONYMS = new Set(["sms", "cbt", "hr", "ict", "jss", "sss", "waec", "neco", "jamb"]);

const TOOL_CATEGORIES: Record<string, { key: string; icon: LucideIcon }[]> = {
  Academics: [
    { key: "scheme-of-work", icon: ScrollText },
    { key: "lesson-notes", icon: FileText },
    { key: "question-bank", icon: HelpCircle },
    { key: "result-templates", icon: ClipboardList },
    { key: "affective", icon: Heart },
    { key: "spreadsheets", icon: Table2 },
  ],
  Finance: [
    { key: "fee-structure", icon: DollarSign },
    { key: "billing", icon: Receipt },
    { key: "payments", icon: CreditCard },
    { key: "debt", icon: AlertTriangle },
    // SCRATCH_CARD_PARKED — quick tile commented out for the MVP launch; restore post-launch.
    // { key: "scratch-cards", icon: Ticket },
    { key: "payroll", icon: Wallet },
  ],
  "People & Staff": [
    { key: "hr", icon: UserCog },
    { key: "invites", icon: UserPlus },
    { key: "staff-attendance", icon: Clock },
  ],
  Facilities: [
    { key: "hostel", icon: Building },
    { key: "bus-tracking", icon: Bus },
    { key: "library", icon: Library },
    { key: "clinic", icon: Stethoscope },
  ],
  Admin: [
    { key: "branding", icon: Palette },
    { key: "features", icon: ToggleLeft },
    { key: "settings", icon: Settings },
    { key: "support", icon: LifeBuoy },
  ],
};

const formatLabel = (value?: string | null) => {
  if (!value) return "";
  return value
    .trim()
    .replace(/[_-]+/g, " ")
    .split(/\s+/)
    .map((word) => {
      const lower = word.toLowerCase();
      if (KNOWN_ACRONYMS.has(lower)) return lower.toUpperCase();
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
};

function statusBadgeTone(status?: string | null): string {
  const normalized = (status || "").trim().toLowerCase();
  if (normalized.includes("trial")) {
    return "bg-amber-50 text-amber-700";
  }
  if (
    normalized.includes("past") ||
    normalized.includes("suspend") ||
    normalized.includes("inactive") ||
    normalized.includes("cancel") ||
    normalized.includes("overdue") ||
    normalized.includes("fail")
  ) {
    return "bg-rose-50 text-rose-700";
  }
  return "bg-emerald-50 text-emerald-700";
}

function localToday() {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

function StatCard({ stat }: { stat: OverviewStat }) {
  const Icon = stat.icon;
  const isTextValue = typeof stat.value === "string" && stat.value.length > 4;
  return (
    <div className="@container flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 text-sm leading-snug text-slate-600">{stat.title}</span>
        {/* The icon steps aside when the tile is too narrow to hold it beside the label. */}
        <div
          aria-hidden="true"
          className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 @min-[10rem]:flex"
        >
          <Icon className="h-5 w-5" strokeWidth={2} />
        </div>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-x-2 gap-y-1">
        <span
          className={cn(
            "font-bold tabular-nums text-slate-900",
            isTextValue ? "text-base leading-9 font-semibold text-slate-600" : "text-3xl",
          )}
        >
          {stat.value}
        </span>
        {stat.href && (
          <Link
            href={stat.href}
            className="flex items-center gap-0.5 rounded text-xs font-semibold text-blue-600 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 pointer-coarse:min-h-11"
          >
            {stat.actionLabel ?? "Manage"}
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>
    </div>
  );
}

export function AdminDesktopOverview({
  slug,
  firstName,
  orgName,
  category,
  type,
  plan,
  status,
  isPrivileged,
  canAddStudent,
  counts,
  showStudents = true,
  showTeachers,
  showParents,
  showClasses,
}: {
  slug: string;
  firstName: string;
  orgName: string;
  category?: string;
  type?: string;
  plan?: string;
  status?: string;
  isPrivileged: boolean;
  canAddStudent: boolean;
  counts: { students: number; teachers: number; parents: number; classes?: number };
  showStudents?: boolean;
  showTeachers: boolean;
  showParents: boolean;
  showClasses: boolean;
}) {
  const base = `/dashboard/school/${slug}`;
  const { visibleNavItems } = useSchoolNavItems();
  const [pendingInvites, setPendingInvites] = useState(0);
  const [attendanceToday, setAttendanceToday] = useState<string>("—");
  const [debt, setDebt] = useState<{ unpaid: number; partial: number; paid: number; debtors: number } | null>(null);
  const [classCount, setClassCount] = useState<number | null>(null);

  const dismissKey = `hanoled_invites_alert_dismissed_${slug}`;
  // The alert only renders after the invites request resolves (client side), so reading
  // sessionStorage here cannot cause a server/client mismatch.
  const [inviteLeaving, setInviteLeaving] = useState(false);
  const [inviteDismissed, setInviteDismissed] = useState(() => {
    try {
      return typeof window !== "undefined" && sessionStorage.getItem(dismissKey) === "1";
    } catch {
      return false;
    }
  });

  // Independent requests, fired together so the first paint is not serialised behind three round trips.
  useEffect(() => {
    if (!isPrivileged) return;
    let cancelled = false;
    const quiet = { showErrorToast: false } as const;

    apiFetch<{ status?: string; accepted?: boolean; expiresAt?: string }[]>(`/admin/invite/pending/${slug}`, quiet)
      .then((invites) => {
        if (cancelled || !Array.isArray(invites)) return;
        const pending = invites.filter((i) => {
          if (i.status) return i.status === "pending";
          if (i.accepted) return false;
          return !(i.expiresAt && new Date(i.expiresAt).getTime() < Date.now());
        });
        setPendingInvites(pending.length);
      })
      .catch(() => {});

    const today = localToday();
    apiFetch<{ overallStats?: { totalRecords?: number; attendanceRate?: number } }>(
      `/attendance/${slug}/reports?startDate=${today}&endDate=${today}`,
      quiet,
    )
      .then((res) => {
        if (cancelled) return;
        const stats = res?.overallStats;
        if (stats && (stats.totalRecords ?? 0) > 0 && typeof stats.attendanceRate === "number") {
          setAttendanceToday(`${Math.round(stats.attendanceRate)}%`);
        } else {
          setAttendanceToday("Not marked");
        }
      })
      .catch(() => {});

    apiFetch<{ data?: { summary?: Record<string, number> }; summary?: Record<string, number> }>(`/debt/overview/${slug}`, quiet)
      .then((res) => {
        if (cancelled) return;
        const summary = res?.data?.summary ?? res?.summary;
        if (summary) {
          setDebt({
            unpaid: summary.unpaidCount ?? 0,
            partial: summary.partialCount ?? 0,
            paid: summary.paidCount ?? 0,
            debtors: summary.totalStudents ?? 0,
          });
        }
      })
      .catch(() => {});

    apiFetch<unknown[]>(`/classes/${slug}`, quiet)
      .then((res) => {
        if (!cancelled && Array.isArray(res)) setClassCount(res.length);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [slug, isPrivileged]);

  const stats: OverviewStat[] = [
    ...(showStudents ? [{ key: "students", title: "Students", value: counts.students, icon: GraduationCap }] : []),
    ...(showTeachers ? [{ key: "teachers", title: "Teachers", value: counts.teachers, icon: Users }] : []),
    ...(showParents ? [{ key: "parents", title: "Parents", value: counts.parents, icon: Users }] : []),
    ...(showClasses
      ? [{ key: "classes", title: "Classes", value: classCount ?? counts.classes ?? "—", icon: Building2, href: `${base}/classes`, actionLabel: "Manage" }]
      : []),
    ...(isPrivileged
      ? [{ key: "attendance", title: "Attendance today", value: attendanceToday, icon: ClipboardCheck, href: `${base}/attendance`, actionLabel: attendanceToday === "Not marked" ? "Mark" : "View" }]
      : []),
  ];

  const byKey = useMemo(() => new Map(visibleNavItems.map((item) => [item.key, item])), [visibleNavItems]);
  const categories = useMemo(
    () =>
      Object.entries(TOOL_CATEGORIES)
        .map(([name, tools]) => [name, tools.filter((tool) => byKey.has(tool.key))] as const)
        .filter(([, tools]) => tools.length > 0),
    [byKey],
  );
  const [activeTool, setActiveTool] = useState<string>("");
  const currentTool = categories.find(([name]) => name === activeTool) ? activeTool : categories[0]?.[0];

  const categoryLabel = formatLabel(category);
  const typeLabel = formatLabel(type);
  const statusLabel = formatLabel(status) || "Active";
  const formattedPlan = formatLabel(plan) || "Free";
  const planLabel = /\bplan$/i.test(formattedPlan) ? formattedPlan : `${formattedPlan} Plan`;

  const hasOutstandingBalance = Boolean(debt && (debt.unpaid > 0 || debt.partial > 0 || debt.debtors > 0));
  const hasAnyFeeActivity = Boolean(debt && (debt.unpaid > 0 || debt.partial > 0 || debt.paid > 0 || debt.debtors > 0));
  const activeToolSlug = (currentTool ?? "tools").toLowerCase().replace(/[^a-z0-9]+/g, "-");

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      {/* Welcome banner */}
      <div className="relative flex items-start justify-between gap-6 overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 to-blue-700 p-7 text-white">
        <div className="relative z-10">
          <h1 className="mb-1 text-2xl font-bold">
            Welcome back
            {firstName ? (
              <>
                , <span className="capitalize">{firstName}</span>
              </>
            ) : null}
          </h1>
          <p className="mb-4 text-blue-100">
            Today&apos;s overview for <span className="capitalize">{orgName}</span>.
          </p>
          <div className="flex w-fit items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-sm">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
            <span className="font-medium">{statusLabel}</span>
            {categoryLabel && (
              <>
                <span aria-hidden="true" className="text-blue-200">·</span>
                <span>{categoryLabel}</span>
              </>
            )}
            <span aria-hidden="true" className="text-blue-200">·</span>
            <span>{planLabel}</span>
          </div>
        </div>
        {canAddStudent && (
          <Link
            href={`${base}/students/new`}
            className="relative z-10 flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-blue-700 transition-colors hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-blue-700"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Student
          </Link>
        )}
        <div aria-hidden="true" className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/10" />
        <div aria-hidden="true" className="absolute bottom-[-40px] right-16 h-32 w-32 rounded-full bg-white/10" />
      </div>

      {/* Pending invites, surfaced here instead of living in the sidebar */}
      {isPrivileged && pendingInvites > 0 && !inviteDismissed && (
        <div className="m-collapsible" data-open={inviteLeaving ? "false" : "true"}>
          <div className="m-rise">
            <div className="flex items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 px-5 py-3.5">
              <div className="flex items-center gap-3">
                <UserPlus className="h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
                <p className="text-sm text-amber-900">
                  <span className="font-semibold">
                    {pendingInvites} pending invite{pendingInvites === 1 ? "" : "s"}
                  </span>{" "}
                  {pendingInvites === 1 ? "is" : "are"} waiting to be accepted.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-4">
                <Link
                  href={`${base}/invites`}
                  className="rounded text-sm font-semibold text-amber-800 hover:text-amber-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 focus-visible:ring-offset-1"
                >
                  Review invites
                </Link>
                <button
                  type="button"
                  aria-label="Dismiss pending invites notice"
                  onClick={() => {
                    // Collapse first, unmount once the collapse has finished.
                    setInviteLeaving(true);
                    window.setTimeout(() => {
                      setInviteDismissed(true);
                      try {
                        sessionStorage.setItem(dismissKey, "1");
                      } catch {
                        /* ignore */
                      }
                    }, 280);
                  }}
                  className="rounded text-sm text-amber-800 hover:text-amber-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 focus-visible:ring-offset-1"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* School Admin Onboarding Guide */}
      {isPrivileged && (
        <RoleOnboardingCard
          storageKey={`admin_${slug}`}
          badgeLabel="School Setup Guide"
          title="Finish setting up your school"
          subtitle="Set up classes, teachers, students, and term fees to get started."
          steps={[
            {
              id: "classes",
              title: "Academic Classes",
              description: "Create classes and arms (e.g. JSS 1A, SS 2B).",
              href: `${base}/classes`,
              actionText: (classCount ?? counts.classes ?? 0) > 0 ? "Review classes" : "Add classes",
              isComplete: (classCount ?? counts.classes ?? 0) > 0,
              icon: Building2,
            },
            {
              id: "teachers",
              title: "Staff & Teachers",
              description: "Add teachers and assign their classes and subjects.",
              href: `${base}/teachers`,
              actionText: counts.teachers > 0 ? "View teachers" : "Invite teachers",
              isComplete: counts.teachers > 0,
              icon: Users,
            },
            {
              id: "students",
              title: "Enroll Students",
              description: "Register student profiles or import class lists.",
              href: counts.students > 0 ? `${base}/students` : `${base}/students/new`,
              actionText: counts.students > 0 ? "View students" : "Enroll students",
              isComplete: counts.students > 0,
              icon: GraduationCap,
            },
            {
              id: "fees",
              title: "Term Fees",
              description: "Set up term fee schedules, invoices, and payment tracking.",
              href: `${base}/fee-structure`,
              actionText: "Set up fees",
              isComplete: false,
              icon: DollarSign,
            },
          ]}
        />
      )}

      {/* Stat row */}
      {/* Tablets and narrow desktops: three across; wide desktops: every stat on one row. */}
      <div
        className="m-stagger grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-[repeat(var(--stat-count),minmax(0,1fr))]"
        style={{ ["--stat-count" as string]: stats.length }}
      >
        {stats.map((stat) => (
          <StatCard key={stat.key} stat={stat} />
        ))}
      </div>

      {/* School info + finance snapshot */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <section
          aria-labelledby="school-info-heading"
          className={cn("rounded-2xl border border-slate-200 bg-white p-6", isPrivileged ? "lg:col-span-3" : "lg:col-span-5")}
        >
          <div className="mb-5 flex items-start justify-between gap-3">
            <h2 id="school-info-heading" className="text-base font-bold text-slate-900">
              School Information
            </h2>
            {isPrivileged && (
              <Link
                href={`${base}/settings`}
                className="shrink-0 rounded text-xs font-semibold text-blue-600 transition-colors hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1"
              >
                Edit school details
              </Link>
            )}
          </div>
          <dl className="grid grid-cols-2 gap-y-5">
            <div>
              <dt className="mb-1 text-xs text-slate-600">Category</dt>
              <dd className="text-sm font-medium text-slate-900">{categoryLabel || "—"}</dd>
            </div>
            <div>
              <dt className="mb-1 text-xs text-slate-600">Type</dt>
              <dd className="text-sm font-medium text-slate-900">{typeLabel || "—"}</dd>
            </div>
            <div>
              <dt className="mb-1 text-xs text-slate-600">Status</dt>
              <dd>
                <span className={cn("inline-block rounded-full px-2.5 py-1 text-xs font-semibold", statusBadgeTone(status))}>
                  {statusLabel}
                </span>
              </dd>
            </div>
            <div>
              <dt className="mb-1 text-xs text-slate-600">Plan</dt>
              <dd className="text-sm font-medium text-slate-900">{formattedPlan}</dd>
            </div>
          </dl>
        </section>

        {isPrivileged && (
          <section
            aria-labelledby="finance-snapshot-heading"
            className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-2"
          >
            <div className="mb-1 flex items-center justify-between gap-2">
              <h2 id="finance-snapshot-heading" className="text-base font-bold text-slate-900">
                Finance Snapshot
              </h2>
              {hasOutstandingBalance && (
                <AlertTriangle className="h-4 w-4 text-amber-500" aria-hidden="true" />
              )}
            </div>
            <p className="mb-5 text-sm text-slate-600">Current term fee status</p>
            <div className="mb-4 grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-red-50 px-3 py-2.5">
                <div className="mb-0.5 text-xs text-red-700">Unpaid</div>
                <div className="text-lg font-bold tabular-nums text-red-800">{debt ? debt.unpaid : "—"}</div>
              </div>
              <div className="rounded-lg bg-amber-50 px-3 py-2.5">
                <div className="mb-0.5 text-xs text-amber-700">Partial</div>
                <div className="text-lg font-bold tabular-nums text-amber-800">{debt ? debt.partial : "—"}</div>
              </div>
              <div className="rounded-lg bg-emerald-50 px-3 py-2.5">
                <div className="mb-0.5 text-xs text-emerald-700">Paid</div>
                <div className="text-lg font-bold tabular-nums text-emerald-800">{debt ? debt.paid : "—"}</div>
              </div>
              <div className="rounded-lg bg-slate-50 px-3 py-2.5">
                <div className="mb-0.5 text-xs text-slate-600">Students owing</div>
                <div className="text-lg font-bold tabular-nums text-slate-800">{debt ? debt.debtors : "—"}</div>
              </div>
            </div>
            {debt && !hasAnyFeeActivity && (
              <p className="mb-4 text-xs text-slate-600">No term invoices recorded yet.</p>
            )}
            <Link
              href={debt && !hasAnyFeeActivity ? `${base}/fee-structure` : `${base}/debt`}
              className="mt-auto flex items-center justify-center gap-1.5 rounded text-sm font-semibold text-blue-600 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1"
            >
              {debt && !hasAnyFeeActivity ? "Set up fees" : "View fee & debt report"}
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </section>
        )}
      </div>

      {/* Tool launcher: everything the sidebar leaves out */}
      {categories.length > 0 && (
        <section
          aria-labelledby="more-tools-heading"
          className="rounded-2xl border border-slate-200 bg-white p-6"
        >
          <div className="mb-1 flex items-center justify-between">
            <h2 id="more-tools-heading" className="text-base font-bold text-slate-900">
              More for your school
            </h2>
          </div>
          <p className="mb-5 text-sm text-slate-600">
            Quick access to academics, finance, staff, facilities, and admin tools.
          </p>

          <div className="mb-5 flex items-center gap-1.5 overflow-x-auto" role="tablist" aria-label="Tool categories">
            {categories.map(([name]) => {
              const tabSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
              return (
                <button
                  key={name}
                  id={`tool-tab-${tabSlug}`}
                  type="button"
                  role="tab"
                  aria-selected={currentTool === name}
                  aria-controls={`tool-panel-${tabSlug}`}
                  onClick={() => setActiveTool(name)}
                  className={cn(
                    "shrink-0 rounded-full px-3.5 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 pointer-coarse:min-h-11",
                    currentTool === name ? "bg-blue-600 font-semibold text-white" : "bg-slate-50 font-medium text-slate-600 hover:bg-slate-100",
                  )}
                >
                  {name}
                </button>
              );
            })}
          </div>

          <div
            key={currentTool}
            id={`tool-panel-${activeToolSlug}`}
            role="tabpanel"
            aria-labelledby={`tool-tab-${activeToolSlug}`}
            className="m-stagger grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3"
          >
            {(categories.find(([name]) => name === currentTool)?.[1] ?? []).map((tool) => {
              const item = byKey.get(tool.key)!;
              const Icon = tool.icon;
              return (
                <Link
                  key={tool.key}
                  href={item.url}
                  className="group flex flex-col items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left transition-[border-color,box-shadow,translate,scale] duration-200 ease-[var(--ease-out-smooth)] hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 active:scale-[0.98]"
                >
                  <div
                    aria-hidden="true"
                    className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-50 transition-colors group-hover:bg-blue-50"
                  >
                    <Icon className="h-5 w-5 text-slate-500 group-hover:text-blue-600" strokeWidth={2} />
                  </div>
                  <span className="text-sm font-medium text-slate-800">{item.title}</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
