"use client";

import { NOTIFICATION_CATEGORY_STYLES } from "@/lib/student-portal-constants";
import { PortalIcon } from "./PortalIcon";
import { useStudentPortal } from "./StudentPortalProvider";

export function DynamicIslandToast() {
  const { dynamicIslandItem, executeNotificationAction } = useStudentPortal();

  if (!dynamicIslandItem) return null;

  const style =
    NOTIFICATION_CATEGORY_STYLES[dynamicIslandItem.category] ??
    NOTIFICATION_CATEGORY_STYLES.Challenges;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-1/2 top-3 z-[90] w-[calc(100%-24px)] max-w-[420px] -translate-x-1/2 sm:top-4"
    >
      <button
        type="button"
        onClick={() => executeNotificationAction(dynamicIslandItem.id)}
        className="portal-animate-island flex w-full items-center gap-3 rounded-[24px] border-[1.5px] border-white/15 bg-[#171714] p-3 text-left text-white shadow-[0_18px_36px_rgba(23,23,20,0.42)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C518]"
      >
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${style.bg} text-[#171714]`}
        >
          <PortalIcon name={dynamicIslandItem.icon} className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#F5C518]">
              {dynamicIslandItem.category} • Just now
            </span>
            <span className="portal-live-pulse h-2 w-2 shrink-0 rounded-full bg-[#86EFAC]" />
          </div>
          <p className="font-display mt-0.5 truncate text-xs font-semibold text-white">
            {dynamicIslandItem.title}
          </p>
          <p className="truncate text-[11px] text-white/70">
            {dynamicIslandItem.body}
          </p>
        </div>
      </button>
    </div>
  );
}
