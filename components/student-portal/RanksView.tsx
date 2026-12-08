"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { fetchChallengeBoard } from "@/lib/student-portal-data";
import {
  Calendar,
  Crown,
  Link2,
  MoreHorizontal,
  Plus,
  Swords,
  Users,
} from "lucide-react";
import type {
  ChallengeScopeFilter,
  LeaderboardTierFilter,
  RanksSubTab,
  SchoolRankSubject,
} from "@/types/student-portal";
import { PortalHeader } from "./PortalHeader";
import { useStudentPortal } from "./StudentPortalProvider";

const SUB_TABS: ReadonlyArray<{ id: RanksSubTab; label: string }> = [
  { id: "list", label: "Challenge List" },
  { id: "boards", label: "CBT Boards" },
  { id: "school", label: "School Ranks" },
];

const SCOPES: readonly ChallengeScopeFilter[] = [
  "All",
  "Peer",
  "School",
  "Department",
  "State",
];

const TIERS: readonly LeaderboardTierFilter[] = [
  "All Levels",
  "JSS 1–3",
  "SS 1–3",
];

const RANK_CLASSES = ["All School", "SS 3", "SS 2", "SS 1", "JSS 3"] as const;
const RANK_SUBJECTS: readonly SchoolRankSubject[] = [
  "Overall",
  "Mathematics",
  "English",
  "Physics",
  "Chemistry",
  "Biology",
];

function resolveSubTab(param: string | null): RanksSubTab {
  if (param === "boards" || param === "school" || param === "list") return param;
  return "list";
}

export function RanksView() {
  const searchParams = useSearchParams();
  const initialTab = resolveSubTab(searchParams.get("tab"));

  const {
    cbtChallenges,
    slug,
    portalLoading,
    upsertChallengeInState,
    selectedBoardChallengeId,
    setSelectedBoardChallengeId,
    setActiveChallengeSheetId,
    setCreateChallengeModalOpen,
    setActivePeerInviteCode,
    schoolRanks,
  } = useStudentPortal();

  const [subTab, setSubTab] = useState<RanksSubTab>(initialTab);
  const [scopeFilter, setScopeFilter] = useState<ChallengeScopeFilter>("All");
  const [boardTier, setBoardTier] = useState<LeaderboardTierFilter>("All Levels");
  const [rankClassFilter, setRankClassFilter] = useState<string>("All School");
  const [rankSubjectFilter, setRankSubjectFilter] =
    useState<SchoolRankSubject>("Overall");
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [boardVersion, setBoardVersion] = useState(0);
  const [boardError, setBoardError] = useState<{ id: string; message: string } | null>(null);

  // Auto-open ChallengeLobbySheet when landing via universal /challenge/[code] link
  const joinParam = searchParams.get("join");
  useEffect(() => {
    if (joinParam && joinParam.trim()) {
      setActivePeerInviteCode(joinParam.trim().toUpperCase());
    }
  }, [joinParam, setActivePeerInviteCode]);

  // Keep query param navigation responsive when deep-linking while already on Ranks
  const paramTab = searchParams.get("tab");
  const [lastParamTab, setLastParamTab] = useState<string | null>(paramTab);
  if (paramTab !== lastParamTab) {
    setLastParamTab(paramTab);
    if (paramTab) {
      setSubTab(resolveSubTab(paramTab));
    }
  }

  // Scope counts computed in a single O(N) pass
  const scopeCounts = useMemo<Record<ChallengeScopeFilter, number>>(() => {
    const counts: Record<ChallengeScopeFilter, number> = {
      All: cbtChallenges.length,
      Peer: 0,
      School: 0,
      Department: 0,
      City: 0,
      State: 0,
    };
    for (let i = 0; i < cbtChallenges.length; i++) {
      counts[cbtChallenges[i].scope] += 1;
    }
    return counts;
  }, [cbtChallenges]);

  const filteredChallenges = useMemo(
    () =>
      scopeFilter === "All"
        ? cbtChallenges
        : cbtChallenges.filter((c) => c.scope === scopeFilter),
    [cbtChallenges, scopeFilter]
  );

  const selectedChallenge = useMemo(
    () =>
      cbtChallenges.find((c) => c.id === selectedBoardChallengeId) ??
      cbtChallenges[0],
    [cbtChallenges, selectedBoardChallengeId]
  );

  const boardId = selectedChallenge?.id;
  useEffect(() => {
    if (subTab !== "boards" || !boardId) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(7_000)]);
    void fetchChallengeBoard(slug, { challengeId: boardId }, signal)
      .then((board) => {
        if (controller.signal.aborted) return;
        upsertChallengeInState(board);
        setBoardError(null);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setBoardError({ id: boardId, message: error instanceof Error ? error.message : "Could not load standings." });
        }
      });
    return () => controller.abort();
  }, [boardId, boardVersion, slug, subTab, upsertChallengeInState]);

  const sortedBoard = useMemo(() => {
    if (!selectedChallenge) return [];
    return selectedChallenge.board.filter((entry) => entry.played !== false &&
      (boardTier === "All Levels" || entry.tier === boardTier));

  }, [boardTier, selectedChallenge]);

  const sortedSchoolRanks = useMemo(() => {
    const base =
      rankClassFilter === "All School"
        ? [...schoolRanks]
        : schoolRanks.filter((s) => s.classLevel === rankClassFilter);
    return base.sort(
      (a, b) => (b.scores[rankSubjectFilter] ?? 0) - (a.scores[rankSubjectFilter] ?? 0)
    );
  }, [rankClassFilter, rankSubjectFilter, schoolRanks]);

  const cbtTop3 = [sortedBoard[1], sortedBoard[0], sortedBoard[2]];
  const schoolTop3 = [
    sortedSchoolRanks[1],
    sortedSchoolRanks[0],
    sortedSchoolRanks[2],
  ];
  const schoolUnit = rankSubjectFilter === "Overall" ? " XP" : "%";

  return (
    <div className="portal-animate-view space-y-4 lg:space-y-6">
      <PortalHeader
        title="Ranks & CBT"
        subtitle="Challenges & Leaderboards • HQB Live"
        icon="trophy"
        iconBgClass="bg-[#F5C518]"
      />

      {/* 3-Tab Pill Switcher */}
      <div
        role="tablist"
        aria-label="Ranks sections"
        className="grid max-w-md grid-cols-3 gap-1 rounded-full border border-black/10 bg-white p-1"
      >
        {SUB_TABS.map((t) => {
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(t.id)}
              className={`font-display min-h-11 rounded-full py-2 text-xs font-semibold transition ${
                active ? "bg-[#171714] text-white shadow-sm" : "text-black/55 hover:text-[#171714]"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* 1. WEEKLY CBT CHALLENGE LIST & MULTIPLAYER ROOMS */}
      {subTab === "list" && (
        <div className="space-y-3.5">
          {/* Challenge Friends Multiplayer Banner */}
          <div className="rounded-[24px] border-[1.5px] border-[#171714] bg-[#C4B5FD] p-4 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-[1.5px] border-[#171714] bg-[#F5C518] text-[#171714]">
                  <Swords className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold leading-tight text-[#171714]">
                    Challenge Friends on WAEC, NECO &amp; JAMB
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-[#171714]/75">
                    Pick subjects, set player limit (1v1 or up to 50), and share one link across Hanoled schools.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCreateChallengeModalOpen(true)}
                className="font-display inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#171714] px-4 py-2.5 text-xs font-bold text-white transition active:scale-95"
              >
                <Plus className="h-4 w-4 text-[#F5C518]" aria-hidden="true" />
                <span>Create Challenge</span>
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const cleaned = joinCodeInput
                  .trim()
                  .replace(/^.*\/challenge\//i, "")
                  .toUpperCase();
                if (cleaned) {
                  setActivePeerInviteCode(cleaned);
                  setJoinCodeInput("");
                }
              }}
              className="mt-3 flex gap-2 border-t border-[#171714]/15 pt-3"
            >
              <div className="relative flex-1">
                <Link2
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#171714]/60"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value)}
                  placeholder="Paste invite link or code (e.g. HNL-ABCD1234)"
                  aria-label="Join challenge by invite code"
                  className="min-h-10 w-full rounded-full border-[1.5px] border-[#171714]/30 bg-white pl-8 pr-3 text-xs font-semibold text-[#171714] placeholder:text-[#171714]/50 focus:border-[#171714] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="font-display min-h-10 shrink-0 rounded-full border-[1.5px] border-[#171714] bg-[#86EFAC] px-4 text-xs font-bold text-[#171714] transition active:scale-95"
              >
                Join Room
              </button>
            </form>
          </div>

          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
            {SCOPES.map((sc) => {
              const active = scopeFilter === sc;
              return (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setScopeFilter(sc)}
                  className={`font-display flex shrink-0 items-center gap-2 rounded-full border-[1.5px] border-[#171714] py-1.5 pl-3.5 pr-2 text-xs font-semibold transition ${
                    active ? "bg-[#171714] text-white" : "bg-white text-[#171714]"
                  }`}
                >
                  <span>{sc === "Peer" ? "Friend Rooms" : sc}</span>
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                      active
                        ? "bg-[#86EFAC] text-[#171714]"
                        : "bg-[#C4B5FD]/55 text-[#171714]"
                    }`}
                  >
                    {scopeCounts[sc]}
                  </span>
                </button>
              );
            })}
          </div>

          {filteredChallenges.length > 0 ? (
            <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
              {filteredChallenges.map((ch) => {
                const isColored = ch.cardFillClass !== "bg-white";
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      if (ch.isPeerRoom && ch.inviteCode) {
                        setActivePeerInviteCode(ch.inviteCode);
                      } else {
                        setActiveChallengeSheetId(ch.id);
                      }
                    }}
                    className={`portal-task-card w-full space-y-3 p-4 text-left ${ch.cardFillClass}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-[15px] font-bold leading-snug text-[#171714]">
                        {ch.title}
                      </h3>
                      <MoreHorizontal
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#171714]"
                        aria-hidden="true"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          isColored
                            ? "bg-[#171714] text-white"
                            : "bg-[#FED7AA] text-[#171714]"
                        }`}
                      >
                        {ch.scopeLabel}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          isColored
                            ? "bg-white/75 text-[#171714]"
                            : "bg-[#C4B5FD]/65 text-[#171714]"
                        }`}
                      >
                        {ch.examBoard ? `${ch.examBoard} • ` : ""}
                        {ch.subjects && ch.subjects.length > 1
                          ? `${ch.subjects.length} Subjects`
                          : ch.subject}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          ch.entered
                            ? "bg-[#171714] text-[#86EFAC]"
                            : "bg-[#BAE6FD] text-[#171714]"
                        }`}
                      >
                        {ch.entered
                          ? "Joined"
                          : ch.maxParticipants && ch.maxParticipants > 0
                            ? `${ch.participants}/${ch.maxParticipants} Slots`
                            : ch.tiers}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-[11px] font-semibold text-[#171714]/75">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{ch.dueDate}</span>
                      </span>
                      <div className="flex items-center gap-2.5">
                        <span className="flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" aria-hidden="true" />
                          {ch.boardLoaded ? (ch.maxParticipants
                            ? `${ch.participants}/${ch.maxParticipants}` : ch.participants) : "—"}
                        </span>
                        <div className="flex -space-x-1.5">
                          {ch.peers.map((p, idx) => (
                            <span
                              key={`${ch.id}-peer-${idx}`}
                              className="font-display flex h-5 w-5 items-center justify-center rounded-full border border-white bg-[#171714] text-[8px] font-bold text-white"
                            >
                              {p}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="rounded-[24px] border-[1.5px] border-dashed border-[#171714]/35 bg-white p-7 text-center">
              <p className="font-display text-sm font-bold text-[#171714]">
                No challenges in this filter yet
              </p>
              <p className="mt-1 text-xs text-[#171714]/70">
                Create a custom WAEC, NECO, or JAMB room above and share the link with friends.
              </p>
            </div>
          )}
        </div>
      )}

      {/* 2. CBT LEADERBOARDS (SEPARATE FROM SCHOOL ACADEMICS) */}
      {subTab === "boards" && !selectedChallenge && (
        <div className="rounded-[24px] border-[1.5px] border-dashed border-[#171714]/35 bg-white p-7 text-center">
          <p className="font-display text-sm font-bold text-[#171714]">
            {portalLoading ? "Loading CBT boards…" : "No active CBT boards yet"}
          </p>
          <p className="mt-1 text-xs text-[#171714]/70">
            Create a friend challenge or join a weekly sprint to see live scores here.
          </p>
        </div>
      )}

      {subTab === "boards" && selectedChallenge && (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-display text-sm font-bold">{selectedChallenge.scopeLabel} standings</p>
            <button type="button" className="min-h-11 rounded-full border border-[#171714]/25 bg-white px-3 text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2"
              onClick={() => { setBoardError(null); setBoardVersion((version) => version + 1); }}>
              Refresh standings
            </button>
          </div>

          {boardError?.id === selectedChallenge.id && (
            <p role="alert" className="rounded-xl bg-[#F9A8D4]/40 p-3 text-sm font-semibold">{boardError.message}</p>
          )}
          {!selectedChallenge.boardLoaded && boardError?.id !== selectedChallenge.id && (
            <p role="status" className="rounded-xl bg-[#ECE9FC] p-3 text-sm font-semibold">Loading standings…</p>
          )}
          {selectedChallenge.myRank && (
            <p className="text-sm font-semibold tabular-nums">Your overall rank is #{selectedChallenge.myRank}.</p>
          )}

          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            {cbtChallenges.map((c) => {
              const active = c.id === selectedChallenge.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedBoardChallengeId(c.id)}
                  className={`font-display min-h-11 shrink-0 rounded-full border-[1.5px] px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "border-[#171714] bg-[#171714] text-[#F5C518]"
                      : "border-black/15 bg-white text-[#171714]"
                  }`}
                >
                  {c.shortName}
                </button>
              );
            })}
          </div>

          <div className="grid max-w-md grid-cols-3 gap-1.5">
            {TIERS.map((t) => {
              const active = boardTier === t;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setBoardTier(t)}
                  className={`font-display min-h-11 rounded-full border-[1.5px] py-1.5 text-[11px] font-semibold transition ${
                    active
                      ? "border-[#171714] bg-[#F5C518] text-[#171714]"
                      : "border-black/15 bg-white text-black/60"
                  }`}
                >
                  {t}
                </button>
              );
            })}
          </div>

          {sortedBoard.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
              {/* 3-Step Podium */}
              <div className="grid grid-cols-3 items-end gap-2 pb-1 pt-6 lg:col-span-5">
                {cbtTop3.map((st, idx) => {
                  if (!st) return <div key={`empty-cbt-${idx}`} />;
                  const rank = idx === 1 ? 1 : idx === 0 ? 2 : 3;
                  const hClass =
                    rank === 1
                      ? "h-28 bg-[#F5C518]"
                      : rank === 2
                        ? "h-22 bg-[#C4B5FD]"
                        : "h-18 bg-[#BAE6FD]";
                  return (
                    <div
                      key={st.id}
                      className="flex flex-col items-center text-center"
                    >
                      <div className="relative mb-1.5">
                        {rank === 1 && (
                          <Crown
                            className="absolute -top-5 left-1/2 h-4 w-4 -translate-x-1/2 fill-[#F5C518] text-[#171714]"
                            aria-hidden="true"
                          />
                        )}
                        <div
                          className={`font-display flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#171714] text-xs font-bold ${st.avatarBgClass} ${
                            st.avatarBgClass === "bg-[#171714]"
                              ? "text-[#F5C518]"
                              : "text-[#171714]"
                          }`}
                        >
                          {st.initials}
                        </div>
                      </div>
                      <p className="font-display w-full truncate text-xs font-bold text-[#171714]">
                        {st.name.split(" ")[0]}
                      </p>
                      <p className="mb-1 w-full truncate text-[9px] font-semibold text-black/50">
                        {st.school}
                      </p>
                      <div
                        className={`flex w-full flex-col items-center justify-center rounded-t-2xl border-[1.5px] border-b-0 border-[#171714] py-2 ${hClass}`}
                      >
                        <span className="font-display text-sm font-bold text-[#171714]">
                          #{rank}
                        </span>
                        <span className="font-display text-[11px] font-bold text-[#171714]">
                          {st.pts} pts
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Ranked Rows */}
              <div className="space-y-2 lg:col-span-7">
                {sortedBoard.map((st, i) => (
                  <div
                    key={st.id}
                    className={`flex items-center justify-between rounded-2xl border-[1.5px] p-3 ${
                      st.isMe
                        ? "border-[#171714] bg-[#F5C518]/30"
                        : "border-black/15 bg-white"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="font-display w-5 text-center text-xs font-bold text-black/55">
                        #{i + 1}
                      </span>
                      <span
                        className={`font-display flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#171714] text-[10px] font-bold ${st.avatarBgClass} ${
                          st.avatarBgClass === "bg-[#171714]"
                            ? "text-[#F5C518]"
                            : "text-[#171714]"
                        }`}
                      >
                        {st.initials}
                      </span>
                      <div className="min-w-0">
                        <p className="font-display truncate text-xs font-bold text-[#171714]">
                          {st.name}
                          {st.isMe && (
                            <span className="ml-1 rounded-full bg-[#171714] px-1.5 py-0.5 text-[9px] text-[#F5C518]">
                              YOU
                            </span>
                          )}
                        </p>
                        <p className="truncate text-[10px] text-black/55">
                          {st.school} • {st.classBadge}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 pl-2 text-right tabular-nums">
                      <p className="font-display text-sm font-bold text-[#171714]">
                        {st.pts} pts
                      </p>
                      <p className="text-[9px] font-semibold text-[#171714]/70">
                        {st.acc}% • {st.speed}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-black/20 bg-white p-6 text-center">
              <p className="font-display text-sm font-bold text-[#171714]">
                No entries in {boardTier} yet
              </p>
            </div>
          )}
        </div>
      )}

      {/* 3. OFFICIAL SCHOOL RANKS */}
      {subTab === "school" && (
        <div className="space-y-3.5">
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            {RANK_CLASSES.map((c) => {
              const active = rankClassFilter === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setRankClassFilter(c)}
                  className={`font-display min-h-11 shrink-0 rounded-full border-[1.5px] px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "border-[#171714] bg-[#171714] text-white"
                      : "border-black/15 bg-white text-[#171714]"
                  }`}
                >
                  {c}
                </button>
              );
            })}
          </div>

          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            {RANK_SUBJECTS.map((s) => {
              const active = rankSubjectFilter === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setRankSubjectFilter(s)}
                  className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                    active
                      ? "border border-[#171714] bg-[#F5C518] text-[#171714]"
                      : "border border-black/10 bg-white text-black/60"
                  }`}
                >
                  {s}
                </button>
              );
            })}
          </div>

          {sortedSchoolRanks.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
            <div className="grid grid-cols-3 items-end gap-2 pb-1 pt-6 lg:col-span-5">
              {schoolTop3.map((st, idx) => {
                if (!st) return <div key={`empty-school-${idx}`} />;
                const rank = idx === 1 ? 1 : idx === 0 ? 2 : 3;
                const hClass =
                  rank === 1
                    ? "h-28 bg-[#F5C518]"
                    : rank === 2
                      ? "h-22 bg-[#C4B5FD]"
                      : "h-18 bg-[#86EFAC]";
                return (
                  <div
                    key={st.id}
                    className="flex flex-col items-center text-center"
                  >
                    <div className="relative mb-1.5">
                      {rank === 1 && (
                        <Crown
                          className="absolute -top-5 left-1/2 h-4 w-4 -translate-x-1/2 fill-[#F5C518] text-[#171714]"
                          aria-hidden="true"
                        />
                      )}
                      <div
                        className={`font-display flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#171714] text-xs font-bold ${st.avatarBgClass} ${
                          st.avatarBgClass === "bg-[#171714]"
                            ? "text-[#F5C518]"
                            : "text-[#171714]"
                        }`}
                      >
                        {st.initials}
                      </div>
                    </div>
                    <p className="font-display w-full truncate text-xs font-bold text-[#171714]">
                      {st.name.split(" ")[0]}
                    </p>
                    <p className="mb-1 text-[10px] font-semibold text-black/45">
                      {st.classLevel}
                    </p>
                    <div
                      className={`flex w-full flex-col items-center justify-center rounded-t-2xl border-[1.5px] border-b-0 border-[#171714] py-2 ${hClass}`}
                    >
                      <span className="font-display text-sm font-bold text-[#171714]">
                        #{rank}
                      </span>
                      <span className="font-display text-[11px] font-bold text-[#171714]">
                        {st.scores[rankSubjectFilter]}
                        {schoolUnit}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2 lg:col-span-7">
              {sortedSchoolRanks.map((st, i) => (
                <div
                  key={st.id}
                  className={`flex items-center justify-between rounded-2xl border-[1.5px] p-3 ${
                    st.isMe
                      ? "border-[#171714] bg-[#F5C518]/30"
                      : "border-black/15 bg-white"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-display w-5 text-center text-xs font-bold text-black/55">
                      #{i + 1}
                    </span>
                    <span
                      className={`font-display flex h-8 w-8 items-center justify-center rounded-full border border-[#171714] text-[10px] font-bold ${st.avatarBgClass} ${
                        st.avatarBgClass === "bg-[#171714]"
                          ? "text-[#F5C518]"
                          : "text-[#171714]"
                      }`}
                    >
                      {st.initials}
                    </span>
                    <div>
                      <p className="font-display text-xs font-bold text-[#171714]">
                        {st.name}
                        {st.isMe && (
                          <span className="ml-1 rounded-full bg-[#171714] px-1.5 py-0.5 text-[9px] text-[#F5C518]">
                            YOU
                          </span>
                        )}
                      </p>
                      <p className="text-[10px] text-black/50">
                        {st.classLevel} • {st.streak}d streak
                      </p>
                    </div>
                  </div>
                  <span className="font-display text-sm font-bold tabular-nums text-[#171714]">
                    {st.scores[rankSubjectFilter]}
                    {schoolUnit}
                  </span>
                </div>
              ))}
            </div>
          </div>
          ) : (
            <div className="rounded-[24px] border-[1.5px] border-dashed border-[#171714]/35 bg-white p-7 text-center">
              <p className="font-display text-sm font-bold text-[#171714]">
                No school rankings in {rankClassFilter} yet
              </p>
              <p className="mt-1 text-xs text-[#171714]/70">
                Rankings populate live as students in your school earn XP and receive published results.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
