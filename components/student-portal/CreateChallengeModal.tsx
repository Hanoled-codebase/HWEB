"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Globe,
  Loader2,
  Lock,
  Swords,
  Timer,
  Users,
  X,
} from "lucide-react";
import {
  createPeerChallengeRoom,
  fetchLiveHqbSubjects,
} from "@/lib/student-portal-data";
import { CANONICAL_HQB_SUBJECTS } from "@/lib/student-portal-constants";
import type { ChallengeExamBoard, HqbSubjectOption } from "@/types/student-portal";
import { useStudentPortal } from "./StudentPortalProvider";
import { useEscapeKey } from "./useEscapeKey";

const BOARDS: ReadonlyArray<{ id: ChallengeExamBoard; label: string }> = [
  { id: "WAEC", label: "WAEC" },
  { id: "NECO", label: "NECO" },
  { id: "JAMB", label: "JAMB" },
  { id: "MIXED", label: "Mixed" },
];

const PLAYER_PRESETS: ReadonlyArray<{ count: number; label: string }> = [
  { count: 2, label: "1v1 Duel (2)" },
  { count: 5, label: "Squad (5)" },
  { count: 10, label: "Class (10)" },
];

const FORMAT_PRESETS: ReadonlyArray<{
  durationSeconds: 45 | 90 | 180;
  questionsCount: 5 | 10 | 15;
  label: string;
}> = [
  { durationSeconds: 45, questionsCount: 5, label: "45s • 5 Qs" },
  { durationSeconds: 90, questionsCount: 10, label: "90s • 10 Qs" },
  { durationSeconds: 180, questionsCount: 15, label: "3m • 15 Qs" },
];

export function CreateChallengeModal() {
  const {
    slug,
    student,
    createChallengeModalOpen,
    setCreateChallengeModalOpen,
    upsertChallengeInState,
    setActivePeerInviteCode,
    triggerConfetti,
    pushLiveNotification,
  } = useStudentPortal();

  const [title, setTitle] = useState("");
  const [examBoard, setExamBoard] = useState<ChallengeExamBoard>("WAEC");
  const [subjectsByBoard, setSubjectsByBoard] = useState<
    Record<string, HqbSubjectOption[]>
  >({});
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(["Mathematics"]);
  const [maxParticipants, setMaxParticipants] = useState<number>(2);
  const [customCapMode, setCustomCapMode] = useState(false);
  const [customCapInput, setCustomCapInput] = useState("6");
  const [formatIdx, setFormatIdx] = useState<number>(0);
  const [visibility, setVisibility] = useState<"invite_only" | "school">("invite_only");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!createChallengeModalOpen) return;
    let cancelled = false;
    fetchLiveHqbSubjects(examBoard)
      .then((items) => {
        if (!cancelled && items.length > 0) {
          setSubjectsByBoard((prev) => ({ ...prev, [examBoard]: items }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [createChallengeModalOpen, examBoard]);

  const availableSubjects = useMemo<readonly HqbSubjectOption[]>(
    () => subjectsByBoard[examBoard] ?? CANONICAL_HQB_SUBJECTS,
    [examBoard, subjectsByBoard],
  );

  const close = () => {
    if (submitting) return;
    setCreateChallengeModalOpen(false);
    setError(null);
  };

  useEscapeKey(createChallengeModalOpen && !submitting, close);

  if (!createChallengeModalOpen) return null;

  const toggleSubject = (subj: string) => {
    setSelectedSubjects((prev) => {
      if (prev.includes(subj)) {
        if (prev.length === 1) return prev;
        return prev.filter((s) => s !== subj);
      }
      if (prev.length >= 4) return prev;
      return [...prev, subj];
    });
  };

  const resolvedCap = customCapMode
    ? Math.max(2, Math.min(50, Number.parseInt(customCapInput, 10) || 2))
    : maxParticipants;

  const format = FORMAT_PRESETS[formatIdx] ?? FORMAT_PRESETS[0];

  const handleCreate = async () => {
    if (selectedSubjects.length === 0) {
      setError("Pick at least 1 subject.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const created = await createPeerChallengeRoom(slug, {
        ...(title.trim().length >= 3 ? { title: title.trim() } : {}),
        examBoard,
        subjects: selectedSubjects,
        maxParticipants: resolvedCap,
        durationSeconds: format.durationSeconds,
        questionsCount: format.questionsCount,
        visibility,
      });

      upsertChallengeInState(created.challenge);
      triggerConfetti(40);
      pushLiveNotification({
        category: "Challenges",
        icon: "swords",
        title: `Challenge Room Created (${created.inviteCode})`,
        body: `Share your link to battle up to ${resolvedCap} students on ${examBoard} ${selectedSubjects.join(", ")}.`,
        meta: `${student.school} • ${format.questionsCount} locked HQB questions`,
        ctaLabel: "Open Room",
        action: { type: "challengeInvite", code: created.inviteCode },
      });

      setCreateChallengeModalOpen(false);
      setTitle("");
      setActivePeerInviteCode(created.inviteCode);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not create challenge room right now. Please retry.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-challenge-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      className="fixed inset-0 z-[72] flex items-end justify-center bg-[#171714]/60 p-2.5 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div className="portal-animate-sheet no-scrollbar max-h-[90dvh] w-full max-w-[490px] overflow-y-auto rounded-[28px] border-[1.5px] border-[#171714] bg-white p-4 shadow-2xl sm:p-5">
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-[1.5px] border-[#171714] bg-[#F5C518] text-[#171714]">
                <Swords className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3
                  id="create-challenge-title"
                  className="font-display text-lg font-bold leading-tight text-[#171714]"
                >
                  Challenge Friends
                </h3>
                <p className="text-xs font-medium text-[#171714]/70">
                  Same locked HQB questions for every player
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={close}
              aria-label="Close create challenge dialog"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-black/5 text-[#171714] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Optional Room Name */}
          <div>
            <label
              htmlFor="challenge-room-name"
              className="font-display mb-1 block text-xs font-bold text-[#171714]"
            >
              Challenge Title <span className="font-normal text-[#171714]/60">(optional)</span>
            </label>
            <input
              id="challenge-room-name"
              type="text"
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`e.g. ${examBoard} ${selectedSubjects[0] ?? "Math"} Showdown`}
              className="w-full rounded-2xl border-[1.5px] border-[#171714]/25 bg-[#FAFAF8] px-3.5 py-2.5 text-sm font-medium text-[#171714] placeholder:text-[#171714]/45 focus:border-[#171714] focus:outline-none"
            />
          </div>

          {/* Exam Board */}
          <div>
            <p className="font-display mb-1.5 text-xs font-bold text-[#171714]">
              Exam Board (HQB Pool)
            </p>
            <div className="grid grid-cols-4 gap-1.5">
              {BOARDS.map((b) => {
                const active = examBoard === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setExamBoard(b.id)}
                    className={`font-display min-h-10 rounded-full border-[1.5px] text-xs font-bold transition ${
                      active
                        ? "border-[#171714] bg-[#171714] text-[#F5C518]"
                        : "border-black/15 bg-white text-[#171714] hover:border-[#171714]/50"
                    }`}
                  >
                    {b.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subjects (1-4) */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <p className="font-display text-xs font-bold text-[#171714]">
                Subjects ({selectedSubjects.length}/4)
              </p>
              <span className="text-[11px] font-semibold text-[#171714]/65">
                Pick 1 to 4
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {availableSubjects.map((opt) => {
                const subj = opt.label;
                const active = selectedSubjects.includes(subj);
                return (
                  <button
                    key={opt.slug}
                    type="button"
                    onClick={() => toggleSubject(subj)}
                    className={`font-display inline-flex min-h-9 items-center gap-1 rounded-full border-[1.5px] px-3 py-1 text-xs font-semibold transition ${
                      active
                        ? "border-[#171714] bg-[#C4B5FD] text-[#171714]"
                        : "border-black/15 bg-[#FAFAF8] text-[#171714]/75 hover:border-[#171714]/45"
                    }`}
                  >
                    {active && <Check className="h-3 w-3 stroke-[2.6]" aria-hidden="true" />}
                    <span>{subj}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Player Capacity */}
          <div>
            <p className="font-display mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#171714]">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>How many players can join?</span>
            </p>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {PLAYER_PRESETS.map((p) => {
                const active = !customCapMode && maxParticipants === p.count;
                return (
                  <button
                    key={p.count}
                    type="button"
                    onClick={() => {
                      setCustomCapMode(false);
                      setMaxParticipants(p.count);
                    }}
                    className={`font-display min-h-10 rounded-full border-[1.5px] px-2.5 text-xs font-bold transition ${
                      active
                        ? "border-[#171714] bg-[#F5C518] text-[#171714]"
                        : "border-black/15 bg-white text-[#171714]/80"
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setCustomCapMode(true)}
                className={`font-display min-h-10 rounded-full border-[1.5px] px-2.5 text-xs font-bold transition ${
                  customCapMode
                    ? "border-[#171714] bg-[#F5C518] text-[#171714]"
                    : "border-black/15 bg-white text-[#171714]/80"
                }`}
              >
                Custom
              </button>
            </div>
            {customCapMode && (
              <div className="mt-2 flex items-center gap-2">
                <label htmlFor="custom-player-cap" className="text-xs font-semibold text-[#171714]/75">
                  Player cap (2–50):
                </label>
                <input
                  id="custom-player-cap"
                  type="number"
                  min={2}
                  max={50}
                  value={customCapInput}
                  onChange={(e) => setCustomCapInput(e.target.value)}
                  className="font-display w-24 rounded-xl border-[1.5px] border-[#171714] bg-[#FAFAF8] px-3 py-1.5 text-center text-sm font-bold text-[#171714]"
                />
              </div>
            )}
          </div>

          {/* Round Speed & Questions */}
          <div>
            <p className="font-display mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#171714]">
              <Timer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Round Speed</span>
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {FORMAT_PRESETS.map((f, idx) => {
                const active = formatIdx === idx;
                return (
                  <button
                    key={f.label}
                    type="button"
                    onClick={() => setFormatIdx(idx)}
                    className={`font-display min-h-10 rounded-full border-[1.5px] text-xs font-bold transition ${
                      active
                        ? "border-[#171714] bg-[#86EFAC] text-[#171714]"
                        : "border-black/15 bg-white text-[#171714]/80"
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cross-School Visibility */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setVisibility("invite_only")}
              className={`flex items-start gap-2 rounded-2xl border-[1.5px] p-3 text-left transition ${
                visibility === "invite_only"
                  ? "border-[#171714] bg-[#BAE6FD]/55"
                  : "border-black/15 bg-[#FAFAF8]"
              }`}
            >
              <Globe className="mt-0.5 h-4 w-4 shrink-0 text-[#171714]" aria-hidden="true" />
              <div>
                <p className="font-display text-xs font-bold text-[#171714]">
                  Any Hanoled School
                </p>
                <p className="text-[10px] text-[#171714]/70">
                  Anyone with your invite link can join
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setVisibility("school")}
              className={`flex items-start gap-2 rounded-2xl border-[1.5px] p-3 text-left transition ${
                visibility === "school"
                  ? "border-[#171714] bg-[#BAE6FD]/55"
                  : "border-black/15 bg-[#FAFAF8]"
              }`}
            >
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#171714]" aria-hidden="true" />
              <div>
                <p className="font-display text-xs font-bold text-[#171714]">
                  My School Only
                </p>
                <p className="text-[10px] text-[#171714]/70">
                  Restricted to {student.school}
                </p>
              </div>
            </button>
          </div>

          {error && (
            <p className="rounded-2xl border border-[#E11D48]/30 bg-[#F9A8D4]/35 px-3.5 py-2.5 text-xs font-semibold text-[#171714]">
              {error}
            </p>
          )}

          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleCreate()}
            className="font-display flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#171714] py-3.5 text-sm font-bold text-white transition active:scale-95 disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#F5C518]" aria-hidden="true" />
            ) : (
              <Swords className="h-4 w-4 text-[#F5C518]" aria-hidden="true" />
            )}
            <span>
              {submitting ? "Locking HQB Questions…" : "Create Room & Get Share Link"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
