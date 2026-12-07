"use client";

import Link from "next/link";
import { Flame, LogOut, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { PortalIcon } from "./PortalIcon";
import { useStudentPortal } from "./StudentPortalProvider";
import { useEscapeKey } from "./useEscapeKey";
import type { PortalIconName } from "@/types/student-portal";

interface SchoolToolLink {
  label: string;
  desc: string;
  subpath: string;
  icon: PortalIconName;
  bgClass: string;
}

export const STUDENT_SCHOOL_TOOLS: readonly SchoolToolLink[] = [
  {
    label: "Homework",
    desc: "Assigned class tasks",
    subpath: "/student/homework",
    icon: "clipboard-list",
    bgClass: "bg-[#F5C518]/40",
  },
  {
    label: "Scheme of Work",
    desc: "Term curriculum plan",
    subpath: "/student/scheme-of-work",
    icon: "compass",
    bgClass: "bg-[#C4B5FD]/50",
  },
  {
    label: "Library",
    desc: "Borrowed books & catalog",
    subpath: "/student/library",
    icon: "library",
    bgClass: "bg-[#86EFAC]/50",
  },
  {
    label: "Invoices",
    desc: "School fees & receipts",
    subpath: "/student/invoices",
    icon: "receipt",
    bgClass: "bg-[#BAE6FD]/60",
  },
];

export function ProfileModal() {
  const { profileOpen, setProfileOpen, student, slug } = useStudentPortal();
  const { logout } = useAuth();

  useEscapeKey(profileOpen, () => setProfileOpen(false));

  if (!profileOpen) return null;

  const pct = Math.min(100, Math.round((student.xp / student.nextLevelXp) * 100));
  const basePath = `/dashboard/school/${encodeURIComponent(slug)}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-profile-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) setProfileOpen(false);
      }}
      className="fixed inset-0 z-[70] flex items-end justify-center bg-[#171714]/55 p-2.5 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div className="portal-animate-sheet no-scrollbar max-h-[88dvh] w-full max-w-[440px] overflow-y-auto rounded-[28px] border-[1.5px] border-[#171714] bg-white p-4 shadow-2xl sm:p-5">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span
              id="student-profile-title"
              className="rounded-full border border-[#171714] bg-[#F5C518] px-3 py-0.5 text-[11px] font-bold text-[#171714]"
            >
              Student Profile
            </span>
            <button
              type="button"
              onClick={() => setProfileOpen(false)}
              aria-label="Close profile"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-black/5 text-[#171714] transition hover:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="font-display flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-[#171714] bg-[#F5C518] text-lg font-bold text-[#171714]">
              {student.initials}
            </div>
            <div className="min-w-0">
              <h3 className="font-display truncate text-lg font-bold text-[#171714]">
                {student.name}
              </h3>
              <p className="truncate text-xs text-black/55">
                {student.classLevel} • {student.school}
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-xs font-bold text-[#15803D]">
                <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{student.streak}-Day Streak</span>
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#171714] p-3.5 text-white">
            <div className="mb-1.5 flex justify-between text-xs font-bold">
              <span className="text-[#F5C518]">{student.levelTitle}</span>
              <span>
                {student.xp.toLocaleString()} / {student.nextLevelXp.toLocaleString()} XP
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-[#F5C518] transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          <div>
            <p className="font-display mb-2 text-[11px] font-bold uppercase tracking-wider text-[#171714]/60">
              Badges
            </p>
            {student.badges.length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                {student.badges.map((badge) => (
                  <div
                    key={badge.name}
                    className="flex items-center gap-2 rounded-2xl border border-black/10 bg-[#FAFAF8] p-2.5"
                  >
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${badge.bgClass} ${badge.colorClass}`}
                    >
                      <PortalIcon name={badge.icon} className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display truncate text-xs font-bold text-[#171714]">
                        {badge.name}
                      </p>
                      <p className="truncate text-[10px] text-[#171714]/65">{badge.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#171714]/25 bg-[#FAFAF8] p-3 text-xs font-medium text-[#171714]/70">
                Complete 10 HQB practice questions or join a CBT challenge to earn your first badge!
              </div>
            )}
          </div>

          <div>
            <p className="font-display mb-2 text-[11px] font-bold uppercase tracking-wider text-black/45">
              School Tools
            </p>
            <div className="grid grid-cols-2 gap-2">
              {STUDENT_SCHOOL_TOOLS.map((tool) => (
                <Link
                  key={tool.subpath}
                  href={`${basePath}${tool.subpath}`}
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2 rounded-2xl border-[1.5px] border-[#171714] bg-white p-2.5 transition hover:bg-[#FAFAF8] active:scale-[0.98]"
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#171714]/15 text-[#171714] ${tool.bgClass}`}
                  >
                    <PortalIcon name={tool.icon} className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display truncate text-xs font-bold text-[#171714]">
                      {tool.label}
                    </p>
                    <p className="truncate text-[10px] text-black/50">{tool.desc}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setProfileOpen(false);
              void logout();
            }}
            className="font-display flex w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-[#171714] bg-white py-3 text-xs font-bold text-[#171714] transition hover:bg-[#FAFAF8] active:scale-95"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
}
