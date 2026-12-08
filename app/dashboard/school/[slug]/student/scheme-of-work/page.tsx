"use client";

import { use, useEffect, useMemo, useState } from "react";
import { BookText, ChevronDown, ChevronRight, Search } from "lucide-react";
import { PortalHeader } from "@/components/student-portal/PortalHeader";
import { apiFetch } from "@/lib/api";

type SowWeek = {
  week: number;
  topic: string;
  objectives?: string;
  activities?: string;
  resources?: string;
  evaluation?: string;
};

type SchemeOfWorkItem = {
  id: string;
  title: string;
  term: string;
  academicYear: string;
  classLevel: { id: string; name: string };
  subject: { id: string; name: string; code?: string | null };
  createdBy?: { user?: { name: string } };
  weeks: SowWeek[];
  createdAt: string;
};

export default function StudentSchemeOfWorkPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);

  const [schemes, setSchemes] = useState<SchemeOfWorkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedSubject, setSelectedSubject] = useState<string>("ALL");
  const [selectedTerm, setSelectedTerm] = useState<string>("ALL");
  const [expandedSchemes, setExpandedSchemes] = useState<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await apiFetch<SchemeOfWorkItem[] | { data?: SchemeOfWorkItem[] }>(
          `/student/${slug}/scheme-of-work`,
        );
        const items = Array.isArray(res) ? res : res?.data ?? [];
        if (!active) return;
        setSchemes(items);
        if (items.length === 1) {
          setExpandedSchemes(new Set([items[0].id]));
        }
      } catch {
        // apiFetch handles toast feedback
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [slug]);

  const subjects = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of schemes) {
      if (s.subject?.id && s.subject?.name) {
        map.set(s.subject.id, s.subject.name);
      }
    }
    return Array.from(map.entries());
  }, [schemes]);

  const terms = useMemo(
    () => Array.from(new Set(schemes.map((s) => s.term).filter(Boolean))),
    [schemes],
  );

  const toggleExpand = (id: string) => {
    setExpandedSchemes((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filteredSchemes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return schemes.filter((s) => {
      if (selectedSubject !== "ALL" && s.subject?.id !== selectedSubject) return false;
      if (selectedTerm !== "ALL" && s.term !== selectedTerm) return false;
      if (!q) return true;
      const topicMatch =
        Array.isArray(s.weeks) &&
        s.weeks.some((w) => w?.topic?.toLowerCase().includes(q));
      return (
        s.title.toLowerCase().includes(q) ||
        Boolean(s.subject?.name?.toLowerCase().includes(q)) ||
        topicMatch
      );
    });
  }, [schemes, selectedSubject, selectedTerm, search]);

  return (
    <div className="portal-animate-view space-y-5">
      <PortalHeader
        title="Scheme of Work"
        subtitle="Term curriculum & weekly topics"
        icon="compass"
        iconBgClass="bg-[#C4B5FD]"
      />

      {/* Search & filter controls */}
      <div className="space-y-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#171714]/60"
            aria-hidden="true"
          />
          <input
            type="search"
            placeholder="Search by topic, keyword, or subject..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search scheme of work"
            className="min-h-11 w-full rounded-2xl border-[1.5px] border-[#171714] bg-white pl-10 pr-4 text-sm font-medium text-[#171714] placeholder:text-[#171714]/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] focus-visible:ring-offset-2"
          />
        </div>

        {(subjects.length > 0 || terms.length > 1) && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            {subjects.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedSubject("ALL")}
                  className={`font-display min-h-10 rounded-full border-[1.5px] border-[#171714] px-3.5 text-xs font-bold transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] ${
                    selectedSubject === "ALL"
                      ? "bg-[#171714] text-white"
                      : "bg-white text-[#171714] hover:bg-[#C4B5FD]/35"
                  }`}
                >
                  All subjects
                </button>
                {subjects.map(([id, name]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSelectedSubject(id)}
                    className={`font-display min-h-10 rounded-full border-[1.5px] border-[#171714] px-3.5 text-xs font-bold transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] ${
                      selectedSubject === id
                        ? "bg-[#171714] text-white"
                        : "bg-white text-[#171714] hover:bg-[#C4B5FD]/35"
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>
            )}

            {terms.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedTerm("ALL")}
                  className={`font-display min-h-10 rounded-full border-[1.5px] border-[#171714] px-3.5 text-xs font-bold transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] ${
                    selectedTerm === "ALL"
                      ? "bg-[#F5C518] text-[#171714]"
                      : "bg-white text-[#171714] hover:bg-[#F5C518]/30"
                  }`}
                >
                  All terms
                </button>
                {terms.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSelectedTerm(t)}
                    className={`font-display min-h-10 rounded-full border-[1.5px] border-[#171714] px-3.5 text-xs font-bold transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] ${
                      selectedTerm === t
                        ? "bg-[#F5C518] text-[#171714]"
                        : "bg-white text-[#171714] hover:bg-[#F5C518]/30"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-36 animate-pulse rounded-[20px] border-[1.5px] border-[#171714]/15 bg-white"
            />
          ))}
        </div>
      ) : filteredSchemes.length === 0 ? (
        <div className="portal-task-card bg-white p-8 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border-[1.5px] border-[#171714] bg-[#C4B5FD] text-[#171714]">
            <BookText className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="font-display text-lg font-bold text-[#171714]">
            No scheme of work found
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs font-medium text-[#171714]/70 sm:text-sm">
            {search || selectedSubject !== "ALL" || selectedTerm !== "ALL"
              ? "No syllabus items match your filters."
              : "Your school has not yet published schemes of work for the subjects in your class."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredSchemes.map((scheme) => {
            const isExpanded = expandedSchemes.has(scheme.id);
            const sortedWeeks = Array.isArray(scheme.weeks)
              ? [...scheme.weeks].sort((a, b) => Number(a.week) - Number(b.week))
              : [];

            return (
              <article
                key={scheme.id}
                className="portal-task-card overflow-hidden bg-white"
              >
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => toggleExpand(scheme.id)}
                  className="flex w-full items-start justify-between gap-3 p-4 text-left transition hover:bg-[#FAFAF8] sm:p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#171714]"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-display inline-flex items-center rounded-full border border-[#171714]/25 bg-[#C4B5FD]/65 px-2.5 py-0.5 text-[11px] font-bold text-[#171714]">
                        {scheme.subject?.name || "Subject"}
                      </span>
                      <span className="font-display inline-flex items-center rounded-full border border-[#171714]/25 bg-[#F5C518]/50 px-2.5 py-0.5 text-[11px] font-bold text-[#171714]">
                        {scheme.term}
                      </span>
                      <span className="inline-flex items-center rounded-full bg-[#FAFAF8] px-2.5 py-0.5 text-[11px] font-semibold text-[#171714]/75 tabular-nums">
                        {scheme.academicYear}
                      </span>
                    </div>

                    <h2 className="font-display text-base font-bold text-[#171714] sm:text-lg">
                      {scheme.title}
                    </h2>

                    <p className="text-xs font-semibold text-[#171714]/65 tabular-nums">
                      {sortedWeeks.length} week{sortedWeeks.length !== 1 ? "s" : ""} scheduled
                      {scheme.createdBy?.user?.name &&
                        ` · Compiled by ${scheme.createdBy.user.name}`}
                    </p>
                  </div>

                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#171714] bg-[#FAFAF8] text-[#171714]"
                  >
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </span>
                </button>

                {isExpanded && (
                  <div className="border-t-[1.5px] border-[#171714]/15 bg-[#FAFAF8]">
                    {sortedWeeks.length === 0 ? (
                      <p className="p-5 text-xs font-medium text-[#171714]/65">
                        No weeks entered for this scheme.
                      </p>
                    ) : (
                      <ol className="divide-y divide-[#171714]/12">
                        {sortedWeeks.map((week, idx) => (
                          <li key={`${scheme.id}-w-${week.week}-${idx}`} className="space-y-2.5 p-4 sm:px-5">
                            <div className="flex items-start gap-3">
                              <span className="font-display flex h-8 min-w-10 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-[#171714] bg-[#F5C518] px-2 text-xs font-bold text-[#171714] tabular-nums">
                                W{week.week}
                              </span>
                              <h3 className="font-display pt-1 text-sm font-bold leading-snug text-[#171714] sm:text-base">
                                {week.topic || "Topic"}
                              </h3>
                            </div>

                            {(week.objectives ||
                              week.activities ||
                              week.resources ||
                              week.evaluation) && (
                              <div className="grid gap-2.5 pl-0 text-xs sm:grid-cols-2 sm:pl-[52px]">
                                {week.objectives && (
                                  <div className="rounded-xl bg-white px-3 py-2">
                                    <span className="font-display font-bold text-[#171714]">
                                      Objectives:{" "}
                                    </span>
                                    <span className="font-medium text-[#171714]/80">
                                      {week.objectives}
                                    </span>
                                  </div>
                                )}
                                {week.activities && (
                                  <div className="rounded-xl bg-white px-3 py-2">
                                    <span className="font-display font-bold text-[#171714]">
                                      Class Activities:{" "}
                                    </span>
                                    <span className="font-medium text-[#171714]/80">
                                      {week.activities}
                                    </span>
                                  </div>
                                )}
                                {week.resources && (
                                  <div className="rounded-xl bg-white px-3 py-2">
                                    <span className="font-display font-bold text-[#171714]">
                                      Resources / Books:{" "}
                                    </span>
                                    <span className="font-medium text-[#171714]/80">
                                      {week.resources}
                                    </span>
                                  </div>
                                )}
                                {week.evaluation && (
                                  <div className="rounded-xl bg-white px-3 py-2">
                                    <span className="font-display font-bold text-[#171714]">
                                      Evaluation:{" "}
                                    </span>
                                    <span className="font-medium text-[#171714]/80">
                                      {week.evaluation}
                                    </span>
                                  </div>
                                )}
                              </div>
                            )}
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
