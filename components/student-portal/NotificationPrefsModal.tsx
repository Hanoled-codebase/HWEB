"use client";

import { BellRing, SlidersHorizontal, X } from "lucide-react";
import type {
  NotificationPreferences,
  PortalIconName,
} from "@/types/student-portal";
import { PortalIcon } from "./PortalIcon";
import { useStudentPortal } from "./StudentPortalProvider";
import { useEscapeKey } from "./useEscapeKey";

interface PrefItemDef {
  key: keyof NotificationPreferences;
  icon: PortalIconName;
  title: string;
  desc: string;
}

export function NotificationPrefsModal() {
  const {
    notifPrefsOpen,
    setNotifPrefsOpen,
    notifPrefs,
    toggleNotificationPref,
    sendTestPushAlert,
    student,
  } = useStudentPortal();

  useEscapeKey(notifPrefsOpen, () => setNotifPrefsOpen(false));

  if (!notifPrefsOpen) return null;

  const prefItems: readonly PrefItemDef[] = [
    {
      key: "examCountdowns",
      icon: "calendar-clock",
      title: "Exam Countdowns",
      desc: "WAEC, NECO & JAMB prep reminders",
    },
    {
      key: "newScores",
      icon: "award",
      title: "New Scores & Reports",
      desc: "CA scores & termly report sheets",
    },
    {
      key: "cbtAlerts",
      icon: "swords",
      title: "CBT Challenge & Rank Alerts",
      desc: "Overtake alerts & arena deadlines",
    },
    {
      key: "streakNudges",
      icon: "flame",
      title: "Daily Streak Nudges",
      desc: `Keep your ${student.streak}-day streak alive`,
    },
    {
      key: "schoolNotices",
      icon: "megaphone",
      title: `${student.school} Announcements`,
      desc: "Timetable changes & assembly news",
    },
    {
      key: "quietHours",
      icon: "moon",
      title: "Quiet Hours (10 PM – 6 AM)",
      desc: "Mute push banners overnight",
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="notif-prefs-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) setNotifPrefsOpen(false);
      }}
      className="fixed inset-0 z-[75] flex items-end justify-center bg-[#171714]/55 p-2.5 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div className="portal-animate-sheet no-scrollbar max-h-[88dvh] w-full max-w-[440px] overflow-y-auto rounded-[28px] border-[1.5px] border-[#171714] bg-white p-4 shadow-2xl sm:p-5">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl border-[1.5px] border-[#171714] bg-[#C4B5FD] text-[#171714]">
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              </span>
              <h3
                id="notif-prefs-title"
                className="font-display text-lg font-bold text-[#171714]"
              >
                Notification Preferences
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setNotifPrefsOpen(false)}
              aria-label="Close notification preferences"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-black/5 text-[#171714] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-2.5">
            {prefItems.map((p) => {
              const isOn = notifPrefs[p.key];
              return (
                <button
                  key={p.key}
                  type="button"
                  role="switch"
                  aria-checked={isOn}
                  onClick={() => toggleNotificationPref(p.key)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-black/10 bg-[#FAFAF8] p-3 text-left transition hover:border-[#171714]/30"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-black/10 bg-white text-[#171714]">
                      <PortalIcon name={p.icon} className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-xs font-bold text-[#171714]">
                        {p.title}
                      </p>
                      <p className="truncate text-[10px] text-black/50">
                        {p.desc}
                      </p>
                    </div>
                  </div>
                  <span
                    className="portal-toggle-track"
                    data-state={isOn ? "on" : "off"}
                    aria-hidden="true"
                  >
                    <span className="portal-toggle-thumb" />
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={sendTestPushAlert}
            className="font-display flex w-full items-center justify-center gap-2 rounded-full bg-[#171714] py-3.5 text-sm font-bold text-white transition active:scale-95"
          >
            <BellRing className="h-4 w-4 text-[#F5C518]" aria-hidden="true" />
            <span>Send Test Push Alert</span>
          </button>
        </div>
      </div>
    </div>
  );
}
