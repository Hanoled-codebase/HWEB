"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { Flame, GraduationCap, Loader2, Zap } from "lucide-react";
import { StudentRouteGuard } from "@/components/dashboard/StudentRouteGuard";
import type { PortalIconName, PortalTabId } from "@/types/student-portal";
import { ConfettiOverlay } from "./ConfettiOverlay";
import { DynamicIslandToast } from "./DynamicIslandToast";
import { PortalIcon } from "./PortalIcon";
import { ProfileModal, STUDENT_SCHOOL_TOOLS } from "./ProfileModal";
import { useStudentPortal } from "./StudentPortalProvider";

function OpeningPanel() {
  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-24 z-[94] mx-auto flex w-fit items-center gap-2 rounded-full bg-[#171714] px-4 py-2 text-sm font-semibold text-white shadow-lg">
      <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />
      Opening…
    </div>
  );
}

const CbtArenaModal = dynamic(() => import("./CbtArenaModal").then((module) => module.CbtArenaModal), { loading: OpeningPanel });
const ChallengeDetailSheet = dynamic(() => import("./ChallengeDetailSheet").then((module) => module.ChallengeDetailSheet), { loading: OpeningPanel });
const ChallengeLobbySheet = dynamic(() => import("./ChallengeLobbySheet").then((module) => module.ChallengeLobbySheet), { loading: OpeningPanel });
const CreateChallengeModal = dynamic(() => import("./CreateChallengeModal").then((module) => module.CreateChallengeModal), { loading: OpeningPanel });
const ExamChecklistModal = dynamic(() => import("./ExamChecklistModal").then((module) => module.ExamChecklistModal), { loading: OpeningPanel });
const NotificationCenterDrawer = dynamic(() => import("./NotificationCenterDrawer").then((module) => module.NotificationCenterDrawer), { loading: OpeningPanel });
const NotificationPrefsModal = dynamic(() => import("./NotificationPrefsModal").then((module) => module.NotificationPrefsModal), { loading: OpeningPanel });
const PracticeQuizModal = dynamic(() => import("./PracticeQuizModal").then((module) => module.PracticeQuizModal), { loading: OpeningPanel });

interface NavTabDef {
  id: PortalTabId;
  icon: PortalIconName;
  label: string;
  subpath: string;
}

const PORTAL_NAV_TABS: readonly NavTabDef[] = [
  { id: "home", icon: "home", label: "Home", subpath: "" },
  { id: "academics", icon: "calendar-days", label: "Academics", subpath: "/student/academics" },
  { id: "practice", icon: "book-open-check", label: "Practice", subpath: "/student/practice" },
  { id: "ranks", icon: "trophy", label: "Ranks", subpath: "/student/ranks" },
];

function resolveActiveTab(pathname: string, slug: string): PortalTabId {
  const clean = pathname.replace(/\/+$/, "");
  const base = `/dashboard/school/${slug}`;
  const encodedBase = `/dashboard/school/${encodeURIComponent(slug)}`;
  const rest = clean.startsWith(base)
    ? clean.slice(base.length)
    : clean.startsWith(encodedBase)
      ? clean.slice(encodedBase.length)
      : "";

  if (rest.startsWith("/student/academics") || rest.startsWith("/student/timetable") || rest.startsWith("/student/results")) {
    return "academics";
  }
  if (rest.startsWith("/student/practice")) {
    return "practice";
  }
  if (rest.startsWith("/student/ranks") || rest.startsWith("/student/pending")) {
    return "ranks";
  }
  return "home";
}

export function StudentPortalShell({
  slug,
  children,
  overlays,
}: {
  slug: string;
  children: ReactNode;
  overlays?: ReactNode;
}) {
  const pathname = usePathname();
  const {
    student, unreadCount, setNotifDrawerOpen, setProfileOpen,
    portalLoading, portalError, refreshPortalBootstrap,
    profileOpen, activeExamModalId, activePracticeLaunch, activeChallengeSheetId,
    createChallengeModalOpen, activePeerInviteCode, activeCbtArenaChallengeId, activePeerPlayCode,
    notifDrawerOpen, notifPrefsOpen,
  } = useStudentPortal();
  const arenaKey = activePeerPlayCode || activeCbtArenaChallengeId;
  const roomOverlayOpen = Boolean(arenaKey || activePeerInviteCode || createChallengeModalOpen);

  const activeTab = resolveActiveTab(pathname, slug);
  const basePath = `/dashboard/school/${encodeURIComponent(slug)}`;
  const xpPct = Math.min(100, Math.round((student.xp / student.nextLevelXp) * 100));

  return (
    <div className="student-portal student-portal-backdrop min-h-[100dvh] w-full text-[#171714]">
      <ConfettiOverlay />
      {!roomOverlayOpen && <DynamicIslandToast />}

      <div className="mx-auto flex min-h-[100dvh] w-full max-w-[1440px] lg:gap-6 lg:p-5">
        {/* Desktop Tactile Left Sidebar (lg+) */}
        <aside
          aria-label="Student Portal Navigation"
          className="hidden lg:sticky lg:top-5 lg:flex lg:h-[calc(100dvh-2.5rem)] lg:w-[272px] lg:shrink-0 lg:flex-col lg:justify-between lg:rounded-[30px] lg:border-[1.5px] lg:border-[#171714] lg:bg-[#FAFAF8] lg:p-5 lg:shadow-[0_18px_40px_-20px_rgba(23,23,20,0.22)]"
        >
          <div className="space-y-5 overflow-y-auto no-scrollbar">
            {/* Brand + School Badge */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-[1.5px] border-[#171714] bg-[#F5C518] text-[#171714]">
                  <GraduationCap className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="font-display truncate text-base font-bold leading-tight text-[#171714]">
                    Hanoled
                  </p>
                  <p className="truncate text-[11px] font-semibold text-black/50">
                    {student.school}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNotifDrawerOpen(true)}
                aria-label={
                  unreadCount > 0
                    ? `Notifications (${unreadCount} unread)`
                    : "Notifications"
                }
                className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#171714] bg-white text-[#171714] transition active:scale-95"
              >
                <PortalIcon name="bell" className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="portal-pulse-gold font-display absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full border-[1.5px] border-[#171714] bg-[#F5C518] px-1 text-[10px] font-bold text-[#171714]">
                    {unreadCount}
                  </span>
                )}
              </button>
            </div>

            {/* Primary 4-Tab Nav */}
            <nav aria-label="Main sections" className="space-y-1.5">
              {PORTAL_NAV_TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <Link
                    key={tab.id}
                    href={`${basePath}${tab.subpath}`}
                    className={`font-display flex items-center gap-3 rounded-2xl border-[1.5px] px-3.5 py-2.5 text-sm font-bold transition ${
                      isActive
                        ? "border-[#171714] bg-[#171714] text-white shadow-sm"
                        : "border-transparent bg-transparent text-[#171714]/75 hover:border-[#171714]/15 hover:bg-white"
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                        isActive ? "bg-[#F5C518] text-[#171714]" : "bg-black/5 text-[#171714]"
                      }`}
                    >
                      <PortalIcon name={tab.icon} className="h-4 w-4" />
                    </span>
                    <span>{tab.label}</span>
                  </Link>
                );
              })}
            </nav>

            {/* School Tools (Existing HSMS Student Routes) */}
            <div className="pt-2">
              <p className="font-display mb-2 px-1 text-[11px] font-bold uppercase tracking-wider text-black/45">
                School Tools
              </p>
              <div className="space-y-1">
                {STUDENT_SCHOOL_TOOLS.map((tool) => {
                  const fullHref = `${basePath}${tool.subpath}`;
                  const isCurrent = pathname.startsWith(fullHref);
                  return (
                    <Link
                      key={tool.subpath}
                      href={fullHref}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                        isCurrent
                          ? "border border-[#171714] bg-[#F5C518]/35 text-[#171714]"
                          : "text-black/65 hover:bg-white hover:text-[#171714]"
                      }`}
                    >
                      <PortalIcon name={tool.icon} className="h-4 w-4 shrink-0" />
                      <span className="truncate">{tool.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bottom Student XP / Profile Card */}
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className="mt-4 w-full rounded-[22px] border-[1.5px] border-[#171714] bg-[#171714] p-3.5 text-left text-white transition active:scale-[0.98]"
          >
            <div className="flex items-center gap-2.5">
              <span className="font-display flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#FAFAF8] bg-[#F5C518] text-xs font-bold text-[#171714]">
                {student.initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display truncate text-xs font-bold text-white">
                  {student.name}
                </p>
                <p className="truncate text-[10px] font-medium text-white/65">
                  {student.classLevel}
                </p>
              </div>
              <span className="flex items-center gap-0.5 rounded-full bg-[#FED7AA] px-2 py-0.5 text-[10px] font-bold text-[#EA580C]">
                <Flame className="h-3 w-3" aria-hidden="true" />
                {student.streak}d
              </span>
            </div>
            <div className="mt-3">
              <div className="mb-1 flex items-center justify-between text-[10px] font-bold">
                <span className="flex items-center gap-1 tabular-nums text-[#F5C518]">
                  <Zap className="h-3 w-3 fill-[#F5C518]" aria-hidden="true" />
                  {student.xp.toLocaleString()} XP
                </span>
                <span className="text-white/75">{student.levelTitle}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-[#F5C518] transition-all duration-300"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
            </div>
          </button>
        </aside>

        {/* Main Scrollable App Surface */}
        <div className="relative flex min-h-[100dvh] min-w-0 flex-1 flex-col bg-[#FAFAF8] lg:min-h-[calc(100dvh-2.5rem)] lg:rounded-[30px] lg:border-[1.5px] lg:border-[#171714] lg:shadow-[0_18px_40px_-20px_rgba(23,23,20,0.22)]">
          <main className="mx-auto w-full max-w-[1080px] flex-1 px-4 pb-[calc(7rem+env(safe-area-inset-bottom,0px))] pt-2 sm:px-6 lg:px-8 lg:pb-10 lg:pt-6">
            {portalError && (
              <div className="my-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#ECE9FC] px-3 py-2 text-sm font-semibold">
                <p role="status">{portalError}</p>
                <button type="button" disabled={portalLoading} onClick={() => void refreshPortalBootstrap()}
                  className="min-h-11 rounded-full bg-[#171714] px-4 text-xs font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60">
                  {portalLoading ? "Refreshing…" : "Refresh portal"}
                </button>
              </div>
            )}
            <StudentRouteGuard slug={slug}>{children}</StudentRouteGuard>
          </main>
        </div>
      </div>

      {/* Floating Dark Pill Bottom Navigation Bar (Mobile & Tablet < lg) */}
      <div className="pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 right-4 z-30 mx-auto max-w-[440px] lg:hidden">
        <nav
          aria-label="Primary mobile navigation"
          className="pointer-events-auto flex items-center justify-between rounded-full bg-[#171714] p-2 shadow-[0_14px_30px_rgba(23,23,20,0.28)]"
        >
          {PORTAL_NAV_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <Link
                key={tab.id}
                href={`${basePath}${tab.subpath}`}
                aria-label={tab.label}
                aria-current={isActive ? "page" : undefined}
                className={`flex h-12 w-12 items-center justify-center rounded-full transition-all duration-200 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C518] ${
                  isActive
                    ? "bg-white text-[#171714] shadow-md"
                    : "text-white/60 hover:text-white"
                }`}
              >
                <PortalIcon
                  name={tab.icon}
                  className={`h-5 w-5 ${isActive ? "stroke-[2.4]" : "stroke-[2]"}`}
                />
              </Link>
            );
          })}
        </nav>
      </div>

      {profileOpen && <ProfileModal />}
      {activeExamModalId && <ExamChecklistModal />}
      {activePracticeLaunch && <PracticeQuizModal />}
      {activeChallengeSheetId && <ChallengeDetailSheet />}
      {createChallengeModalOpen && <CreateChallengeModal />}
      {activePeerInviteCode && <ChallengeLobbySheet key={activePeerInviteCode} />}
      {arenaKey && <CbtArenaModal key={arenaKey} />}
      {notifDrawerOpen && <NotificationCenterDrawer />}
      {notifPrefsOpen && <NotificationPrefsModal />}
      {overlays}
    </div>
  );
}
