"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BellOff,
  CheckCheck,
  Info,
  Mail,
  MailOpen,
  Pin,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { NOTIFICATION_CATEGORY_STYLES } from "@/lib/student-portal-constants";
import type {
  NotificationFilterCategory,
  PortalNotification,
} from "@/types/student-portal";
import { PortalIcon } from "./PortalIcon";
import { useStudentPortal } from "./StudentPortalProvider";
import { useEscapeKey } from "./useEscapeKey";

const FILTER_DEFS: ReadonlyArray<{
  key: NotificationFilterCategory;
  badgeBg: string;
}> = [
  { key: "All", badgeBg: "bg-[#F5C518]" },
  { key: "Unread", badgeBg: "bg-[#F9A8D4]" },
  { key: "Exams", badgeBg: "bg-[#F5C518]" },
  { key: "Results", badgeBg: "bg-[#86EFAC]" },
  { key: "Challenges", badgeBg: "bg-[#C4B5FD]" },
  { key: "School", badgeBg: "bg-[#BAE6FD]" },
];

export function NotificationCenterDrawer() {
  const {
    notifDrawerOpen,
    setNotifDrawerOpen,
    setNotifPrefsOpen,
    notifications,
    unreadCount,
    expandedNotifId,
    setExpandedNotifId,
    markAllNotificationsRead,
    clearReadNotifications,
    refreshPortalBootstrap,
    markNotificationRead,
    toggleNotificationRead,
    toggleNotificationPin,
    dismissNotification,
    executeNotificationAction,
  } = useStudentPortal();

  const [category, setCategory] = useState<NotificationFilterCategory>("All");

  // Single O(N) pass for all filter badge counts
  const counts = useMemo<Record<NotificationFilterCategory, number>>(() => {
    const map: Record<NotificationFilterCategory, number> = {
      All: notifications.length,
      Unread: unreadCount,
      Exams: 0,
      Results: 0,
      Challenges: 0,
      School: 0,
    };
    for (let i = 0; i < notifications.length; i++) {
      map[notifications[i].category] += 1;
    }
    return map;
  }, [notifications, unreadCount]);

  const groups = useMemo(() => {
    const filtered = notifications.filter((n) => {
      if (category === "All") return true;
      if (category === "Unread") return n.unread;
      return n.category === category;
    });

    const pinned: PortalNotification[] = [];
    const today: PortalNotification[] = [];
    const yesterday: PortalNotification[] = [];
    const earlier: PortalNotification[] = [];

    for (let i = 0; i < filtered.length; i++) {
      const item = filtered[i];
      if (item.pinned) {
        pinned.push(item);
      } else if (item.group === "Today") {
        today.push(item);
      } else if (item.group === "Yesterday") {
        yesterday.push(item);
      } else {
        earlier.push(item);
      }
    }

    return [
      { label: "Pinned", items: pinned },
      { label: "Today", items: today },
      { label: "Yesterday", items: yesterday },
      { label: "Earlier This Week", items: earlier },
    ].filter((g) => g.items.length > 0);
  }, [category, notifications]);

  useEscapeKey(notifDrawerOpen, () => setNotifDrawerOpen(false));

  if (!notifDrawerOpen) return null;

  const handleCardClick = (n: PortalNotification) => {
    if (n.unread) markNotificationRead(n.id);
    setExpandedNotifId(expandedNotifId === n.id ? null : n.id);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="notif-center-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) setNotifDrawerOpen(false);
      }}
      className="fixed inset-0 z-[65] flex justify-end bg-[#171714]/45 backdrop-blur-[2px]"
    >
      <section className="portal-animate-notif-drawer flex h-full w-full flex-col overflow-hidden bg-[#FAFAF8] lg:max-w-[460px] lg:border-l-[1.5px] lg:border-[#171714] lg:shadow-2xl">
        {/* Sticky Top Bar */}
        <div className="shrink-0 space-y-3 border-b border-black/10 bg-[#FAFAF8] px-4 pb-3 pt-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setNotifDrawerOpen(false)}
                aria-label="Back from notifications"
                className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[#171714] bg-white text-[#171714] transition active:scale-95"
              >
                <ArrowLeft className="h-4 w-4 stroke-[2.4]" aria-hidden="true" />
              </button>
              <div className="flex items-center gap-2">
                <h1
                  id="notif-center-title"
                  className="font-display text-xl font-bold text-[#171714]"
                >
                  Notifications
                </h1>
                {unreadCount > 0 && (
                  <span className="font-display rounded-full border-[1.5px] border-[#171714] bg-[#F5C518] px-2.5 py-0.5 text-[11px] font-bold text-[#171714]">
                    {unreadCount}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={markAllNotificationsRead}
                title="Mark all read"
                aria-label="Mark all notifications read"
                className="flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-[#171714] bg-white text-[#171714] transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714]"
              >
                <CheckCheck className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setNotifPrefsOpen(true)}
                title="Notification Settings"
                aria-label="Notification preferences"
                className="flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-[#171714] bg-[#171714] text-[#F5C518] transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C518]"
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Task-List Styled Category Filter Pills */}
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            {FILTER_DEFS.map((f) => {
              const active = category === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setCategory(f.key)}
                  className={`font-display flex shrink-0 items-center gap-1.5 rounded-full border-[1.5px] border-[#171714] py-1.5 pl-3 pr-1.5 text-xs font-semibold transition ${
                    active ? "bg-[#171714] text-white" : "bg-white text-[#171714]"
                  }`}
                >
                  <span>{f.key}</span>
                  <span
                    className={`flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-[#171714] ${f.badgeBg}`}
                  >
                    {counts[f.key]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Summary Strip + Clear Read */}
          <div className="flex items-center justify-between px-0.5 text-[11px] font-semibold text-black/55">
            <span>
              {unreadCount} unread alert{unreadCount === 1 ? "" : "s"} • Pinned notices on top
            </span>
            <button
              type="button"
              onClick={clearReadNotifications}
              className="font-bold text-[#171714] underline decoration-black/30 active:opacity-70"
            >
              Clear Read
            </button>
          </div>
        </div>

        {/* Scrollable Notification Feed */}
        <div className="no-scrollbar flex-1 space-y-4 overflow-y-auto px-4 pb-10 pt-3">
          {groups.length > 0 ? (
            groups.map((g) => (
              <div key={g.label} className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <span className="font-display flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-black/45">
                    {g.label === "Pinned" && (
                      <Pin className="h-3 w-3 text-[#171714]" aria-hidden="true" />
                    )}
                    <span>{g.label}</span>
                  </span>
                  <span className="text-[10px] font-bold text-black/35">
                    {g.items.length}
                  </span>
                </div>

                {g.items.map((n) => {
                  const style =
                    NOTIFICATION_CATEGORY_STYLES[n.category] ??
                    NOTIFICATION_CATEGORY_STYLES.School;
                  const expanded = expandedNotifId === n.id;

                  return (
                    <div
                      key={n.id}
                      onClick={() => handleCardClick(n)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleCardClick(n);
                        }
                      }}
                      className={`portal-task-card relative cursor-pointer overflow-hidden ${
                        n.unread ? "bg-white shadow-sm" : "bg-white/65 opacity-90"
                      }`}
                    >
                      {n.unread && (
                        <div
                          className={`absolute bottom-0 left-0 top-0 w-1.5 ${style.bar}`}
                        />
                      )}

                      <div className={`p-3.5 ${n.unread ? "pl-4" : ""}`}>
                        <div className="flex items-start gap-3">
                          <div
                            className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#171714]/15 text-[#171714] ${style.iconBg}`}
                          >
                            <PortalIcon
                              name={n.icon}
                              className="h-4 w-4 stroke-[2.2]"
                            />
                            {n.unread && (
                              <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-[#171714] bg-[#F5C518]" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-1.5">
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold text-[#171714] ${style.bg}`}
                                >
                                  {n.category}
                                </span>
                                {n.highPriority && (
                                  <span className="rounded-full bg-[#171714] px-1.5 py-0.5 text-[9px] font-bold text-[#F5C518]">
                                    HIGH
                                  </span>
                                )}
                              </div>
                              <span className="shrink-0 text-[10px] font-semibold text-black/45">
                                {n.time}
                              </span>
                            </div>

                            <h4 className="font-display mt-1.5 text-[13.5px] font-bold leading-snug text-[#171714]">
                              {n.title}
                            </h4>
                            <p className="mt-0.5 text-xs leading-relaxed text-black/65">
                              {n.body}
                            </p>

                            {expanded && (
                              <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-black/10 bg-[#FAFAF8] p-2.5 text-[11px] font-medium text-black/70">
                                <Info
                                  className="h-3.5 w-3.5 shrink-0 text-[#171714]"
                                  aria-hidden="true"
                                />
                                <span>{n.meta}</span>
                              </div>
                            )}

                            <div className="mt-3 flex items-center justify-between gap-2 border-t border-black/5 pt-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  executeNotificationAction(n.id);
                                }}
                                className="font-display inline-flex items-center gap-1.5 rounded-full bg-[#171714] px-3.5 py-1.5 text-[11px] font-semibold text-white transition active:scale-95"
                              >
                                <span>{n.ctaLabel}</span>
                                <ArrowRight
                                  className="h-3 w-3 text-[#F5C518]"
                                  aria-hidden="true"
                                />
                              </button>

                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleNotificationPin(n.id);
                                  }}
                                  title={n.pinned ? "Unpin" : "Pin"}
                                  aria-label={
                                    n.pinned ? "Unpin notification" : "Pin notification"
                                  }
                                  className={`flex h-9 w-9 pointer-coarse:min-h-11 pointer-coarse:min-w-11 items-center justify-center rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] ${
                                    n.pinned
                                      ? "border border-[#171714] bg-[#F5C518] text-[#171714]"
                                      : "bg-black/5 text-[#171714]/70 hover:bg-black/10"
                                  }`}
                                >
                                  <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleNotificationRead(n.id);
                                  }}
                                  title={n.unread ? "Mark as read" : "Mark as unread"}
                                  aria-label={
                                    n.unread ? "Mark as read" : "Mark as unread"
                                  }
                                  className="flex h-9 w-9 pointer-coarse:min-h-11 pointer-coarse:min-w-11 items-center justify-center rounded-full bg-black/5 text-[#171714]/70 transition hover:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714]"
                                >
                                  {n.unread ? (
                                    <MailOpen className="h-3.5 w-3.5" aria-hidden="true" />
                                  ) : (
                                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    dismissNotification(n.id);
                                  }}
                                  title="Dismiss"
                                  aria-label="Dismiss notification"
                                  className="flex h-9 w-9 pointer-coarse:min-h-11 pointer-coarse:min-w-11 items-center justify-center rounded-full bg-black/5 text-[#171714]/70 transition hover:bg-[#F9A8D4]/50 hover:text-[#E11D48] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714]"
                                >
                                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))
          ) : (
            <div className="mt-4 space-y-3 rounded-[24px] border-[1.5px] border-dashed border-[#171714]/40 bg-white p-7 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border-[1.5px] border-[#171714] bg-[#C4B5FD]/40 text-[#171714]">
                <BellOff className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[#171714]">
                  All caught up!
                </h3>
                <p className="mt-0.5 text-xs text-black/55">
                  No notifications in &quot;{category}&quot; right now.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  void refreshPortalBootstrap();
                  setCategory("All");
                }}
                className="font-display inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#171714] px-4 py-2.5 text-xs font-semibold text-white transition active:scale-95"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#F5C518]" aria-hidden="true" />
                <span>Refresh Alerts</span>
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
