"use client";

import { Bell } from "lucide-react";
import type { PortalIconName } from "@/types/student-portal";
import { PortalIcon } from "./PortalIcon";
import { useStudentPortal } from "./StudentPortalProvider";

export function HeaderBellButton() {
  const { unreadCount, setNotifDrawerOpen } = useStudentPortal();

  return (
    <button
      type="button"
      onClick={() => setNotifDrawerOpen(true)}
      aria-label={
        unreadCount > 0
          ? `Notifications (${unreadCount} unread)`
          : "Notifications"
      }
      className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#171714] bg-white text-[#171714] shadow-sm transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] focus-visible:ring-offset-2"
    >
      <Bell className="h-4 w-4 stroke-[2.3]" aria-hidden="true" />
      {unreadCount > 0 && (
        <span className="portal-pulse-gold font-display absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full border-[1.5px] border-[#171714] bg-[#F5C518] px-1 text-[10px] font-bold text-[#171714]">
          {unreadCount}
        </span>
      )}
    </button>
  );
}

interface PortalHeaderProps {
  title: string;
  subtitle: string;
  icon: PortalIconName;
  iconBgClass: string;
}

export function PortalHeader({
  title,
  subtitle,
  icon,
  iconBgClass,
}: PortalHeaderProps) {
  return (
    <header className="flex items-center justify-between pt-1">
      <div className="flex items-center gap-2.5">
        <div
          className={`flex h-10 w-10 items-center justify-center rounded-xl border-[1.5px] border-[#171714] text-[#171714] ${iconBgClass}`}
        >
          <PortalIcon name={icon} className="h-5 w-5" />
        </div>
        <div>
          <h1 className="font-display text-xl font-bold leading-tight text-[#171714]">
            {title}
          </h1>
          <p className="text-[11px] font-semibold text-[#171714]/70">{subtitle}</p>
        </div>
      </div>
      <HeaderBellButton />
    </header>
  );
}
