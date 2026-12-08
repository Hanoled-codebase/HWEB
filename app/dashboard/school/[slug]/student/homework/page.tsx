"use client";

import { use, useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Library,
  Loader2,
  MessageSquare,
  Search,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { DiscussionBoard } from "@/components/dashboard/DiscussionBoard";
import { PortalHeader } from "@/components/student-portal/PortalHeader";
import { useEscapeKey } from "@/components/student-portal/useEscapeKey";
import { useOrganization } from "@/hooks/useOrganization";
import { apiFetch } from "@/lib/api";

type HomeworkSubmission = {
  id: string;
  fileUrl: string;
  score: number | null;
  feedback: string | null;
  submittedAt: string;
  gradedAt: string | null;
};

type StudentHomework = {
  id: string;
  title: string;
  description?: string | null;
  dueDate?: string | null;
  totalMarks?: number | null;
  fileUrl?: string | null;
  createdAt: string;
  classLevelId: string;
  subjectId: string;
  classLevel?: { id: string; name: string };
  subject?: { id: string; name: string; code?: string | null };
  createdBy?: { id: string; user?: { name: string } };
  submissions?: HomeworkSubmission[];
};

type StudyMaterial = {
  id: string;
  title: string;
  description?: string | null;
  fileUrl: string;
  fileType?: string | null;
  tags?: string[];
  createdAt: string;
  subject?: { id: string; name: string } | null;
  uploadedBy?: { id: string; user?: { name: string } } | null;
};

function formatDueDate(dueDate?: string | null) {
  if (!dueDate) return { label: "No due date", overdue: false, urgent: false };
  const due = new Date(dueDate);
  const now = new Date();
  const diffDays = Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  const formatted = due.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  if (diffDays < 0) return { label: `Overdue (${formatted})`, overdue: true, urgent: false };
  if (diffDays === 0) return { label: "Due today", overdue: false, urgent: true };
  if (diffDays <= 2) return { label: `Due in ${diffDays}d (${formatted})`, overdue: false, urgent: true };
  return { label: `Due ${formatted}`, overdue: false, urgent: false };
}

export default function StudentHomeworkPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const { currentStudent } = useOrganization();
  const classLevelId = currentStudent?.classLevel?.id;

  const [activeTab, setActiveTab] = useState<"assignments" | "materials">("assignments");
  const [homeworkList, setHomeworkList] = useState<StudentHomework[]>([]);
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [loadingHw, setLoadingHw] = useState(true);
  const [loadingMat, setLoadingMat] = useState(true);

  const [hwSearch, setHwSearch] = useState("");
  const [selectedSubject, setSelectedSubject] = useState<string>("ALL");
  const [matSearch, setMatSearch] = useState("");

  const [submittingHw, setSubmittingHw] = useState<StudentHomework | null>(null);
  const [fileUrlInput, setFileUrlInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [activeMaterial, setActiveMaterial] = useState<{ id: string; title: string } | null>(null);

  const closeSubmitModal = useCallback(() => {
    if (isSubmitting) return;
    setSubmittingHw(null);
    setFileUrlInput("");
  }, [isSubmitting]);

  useEscapeKey(Boolean(submittingHw), closeSubmitModal);

  const loadData = useCallback(async () => {
    try {
      const [hwRes, classMat, genMat] = await Promise.all([
        apiFetch<StudentHomework[]>(`/${slug}/my-homework`).catch(() => []),
        classLevelId
          ? apiFetch<StudyMaterial[]>(`/${slug}/study-materials`, {
              params: { classLevelId },
            }).catch(() => [])
          : Promise.resolve([]),
        apiFetch<StudyMaterial[]>(`/${slug}/study-materials`, {
          params: { general: "true" },
        }).catch(() => []),
      ]);
      setHomeworkList(Array.isArray(hwRes) ? hwRes : []);
      const combined = [
        ...(Array.isArray(classMat) ? classMat : []),
        ...(Array.isArray(genMat) ? genMat : []),
      ];
      const unique = Array.from(new Map(combined.map((m) => [m.id, m])).values());
      setMaterials(unique);
    } finally {
      setLoadingHw(false);
      setLoadingMat(false);
    }
  }, [slug, classLevelId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const subjects = useMemo(() => {
    const map = new Map<string, string>();
    for (const hw of homeworkList) {
      if (hw.subject?.id && hw.subject?.name) {
        map.set(hw.subject.id, hw.subject.name);
      }
    }
    return Array.from(map.entries());
  }, [homeworkList]);

  const counts = useMemo(() => {
    let pending = 0;
    let submitted = 0;
    let graded = 0;
    for (const hw of homeworkList) {
      const sub = hw.submissions?.[0];
      if (!sub) pending += 1;
      else if (typeof sub.score === "number") graded += 1;
      else submitted += 1;
    }
    return { pending, submitted, graded };
  }, [homeworkList]);

  const filteredHomework = useMemo(() => {
    const q = hwSearch.trim().toLowerCase();
    return homeworkList.filter((hw) => {
      if (selectedSubject !== "ALL" && hw.subjectId !== selectedSubject) return false;
      if (!q) return true;
      return (
        hw.title.toLowerCase().includes(q) ||
        Boolean(hw.subject?.name?.toLowerCase().includes(q)) ||
        Boolean(hw.description?.toLowerCase().includes(q))
      );
    });
  }, [homeworkList, selectedSubject, hwSearch]);

  const filteredMaterials = useMemo(() => {
    const q = matSearch.trim().toLowerCase();
    if (!q) return materials;
    return materials.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        Boolean(m.subject?.name?.toLowerCase().includes(q)) ||
        Boolean(m.description?.toLowerCase().includes(q)),
    );
  }, [materials, matSearch]);

  async function handleConfirmSubmit() {
    if (!submittingHw) return;
    const trimmed = fileUrlInput.trim();
    if (!trimmed) {
      toast.error("Please enter a link to your completed assignment");
      return;
    }
    if (!/^https?:\/\//i.test(trimmed)) {
      toast.error("Link must start with http:// or https://");
      return;
    }

    try {
      setIsSubmitting(true);
      await apiFetch(`/${slug}/homework/${submittingHw.id}/submit`, {
        method: "POST",
        body: JSON.stringify({ fileUrl: trimmed }),
      });
      toast.success("Assignment submitted successfully");
      setSubmittingHw(null);
      setFileUrlInput("");
      await loadData();
    } catch {
      // apiFetch handles toast feedback
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="portal-animate-view space-y-5">
      <PortalHeader
        title="Homework"
        subtitle="Assignments & study materials"
        icon="clipboard-list"
        iconBgClass="bg-[#F5C518]"
      />

      {/* Status overview pills */}
      {!loadingHw && homeworkList.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#171714] bg-[#F5C518] px-3 py-1 text-xs font-bold text-[#171714] tabular-nums">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {counts.pending} Pending
          </span>
          <span className="font-display inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#171714] bg-[#BAE6FD] px-3 py-1 text-xs font-bold text-[#171714] tabular-nums">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            {counts.submitted} Submitted
          </span>
          <span className="font-display inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#171714] bg-[#86EFAC] px-3 py-1 text-xs font-bold text-[#171714] tabular-nums">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            {counts.graded} Graded
          </span>
        </div>
      )}

      {/* Tactile segmented tab switcher */}
      <div
        role="tablist"
        aria-label="Homework sections"
        className="grid grid-cols-2 gap-1 rounded-full border-[1.5px] border-[#171714] bg-white p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "assignments"}
          onClick={() => setActiveTab("assignments")}
          className={`font-display flex min-h-11 items-center justify-center gap-2 rounded-full px-3 text-xs font-bold transition sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] focus-visible:ring-offset-1 ${
            activeTab === "assignments"
              ? "bg-[#171714] text-white"
              : "text-[#171714]/75 hover:bg-[#FAFAF8] hover:text-[#171714]"
          }`}
        >
          <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Assignments</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
              activeTab === "assignments"
                ? "bg-[#F5C518] text-[#171714]"
                : "bg-[#171714]/10 text-[#171714]"
            }`}
          >
            {homeworkList.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "materials"}
          onClick={() => setActiveTab("materials")}
          className={`font-display flex min-h-11 items-center justify-center gap-2 rounded-full px-3 text-xs font-bold transition sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] focus-visible:ring-offset-1 ${
            activeTab === "materials"
              ? "bg-[#171714] text-white"
              : "text-[#171714]/75 hover:bg-[#FAFAF8] hover:text-[#171714]"
          }`}
        >
          <Library className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Study Materials</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
              activeTab === "materials"
                ? "bg-[#C4B5FD] text-[#171714]"
                : "bg-[#171714]/10 text-[#171714]"
            }`}
          >
            {materials.length}
          </span>
        </button>
      </div>

      {/* TAB 1: ASSIGNMENTS */}
      {activeTab === "assignments" && (
        <section aria-label="Homework assignments" className="space-y-4">
          <div className="space-y-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#171714]/60"
                aria-hidden="true"
              />
              <input
                type="search"
                placeholder="Search assignments by topic or subject..."
                value={hwSearch}
                onChange={(e) => setHwSearch(e.target.value)}
                aria-label="Search assignments"
                className="min-h-11 w-full rounded-2xl border-[1.5px] border-[#171714] bg-white pl-10 pr-4 text-sm font-medium text-[#171714] placeholder:text-[#171714]/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] focus-visible:ring-offset-2"
              />
            </div>

            {subjects.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedSubject("ALL")}
                  className={`font-display min-h-10 rounded-full border-[1.5px] border-[#171714] px-3.5 text-xs font-bold transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] focus-visible:ring-offset-2 ${
                    selectedSubject === "ALL"
                      ? "bg-[#171714] text-white"
                      : "bg-white text-[#171714] hover:bg-[#F5C518]/30"
                  }`}
                >
                  All subjects
                </button>
                {subjects.map(([id, name]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSelectedSubject(id)}
                    className={`font-display min-h-10 rounded-full border-[1.5px] border-[#171714] px-3.5 text-xs font-bold transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] focus-visible:ring-offset-2 ${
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
          </div>

          {loadingHw ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-48 animate-pulse rounded-[20px] border-[1.5px] border-[#171714]/15 bg-white"
                />
              ))}
            </div>
          ) : filteredHomework.length === 0 ? (
            <div className="portal-task-card bg-white p-8 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border-[1.5px] border-[#171714] bg-[#86EFAC] text-[#171714]">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#171714]">
                All caught up!
              </h2>
              <p className="mx-auto mt-1 max-w-md text-xs font-medium text-[#171714]/70 sm:text-sm">
                {hwSearch || selectedSubject !== "ALL"
                  ? "No assignments match your search or filter criteria."
                  : "No homework assignments are currently pending for your class."}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {filteredHomework.map((hw) => {
                const submission = hw.submissions?.[0];
                const isSubmitted = Boolean(submission);
                const isGraded = typeof submission?.score === "number";
                const due = formatDueDate(hw.dueDate);

                const statusPillClass = isGraded
                  ? "bg-[#86EFAC] text-[#171714]"
                  : isSubmitted
                    ? "bg-[#BAE6FD] text-[#171714]"
                    : due.overdue
                      ? "bg-[#F9A8D4] text-[#171714]"
                      : "bg-[#F5C518] text-[#171714]";
                const statusText = isGraded
                  ? "Graded"
                  : isSubmitted
                    ? "Submitted"
                    : due.overdue
                      ? "Overdue"
                      : "Pending";

                return (
                  <article
                    key={hw.id}
                    className="portal-task-card flex flex-col justify-between gap-4 bg-white p-4 sm:p-5"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-display inline-flex items-center rounded-full border border-[#171714]/25 bg-[#C4B5FD]/55 px-2.5 py-0.5 text-[11px] font-bold text-[#171714]">
                            {hw.subject?.name || "Subject"}
                          </span>
                          {hw.totalMarks ? (
                            <span className="text-xs font-semibold text-[#171714]/70 tabular-nums">
                              {hw.totalMarks} marks
                            </span>
                          ) : null}
                        </div>
                        <span
                          className={`font-display shrink-0 rounded-full border border-[#171714] px-2.5 py-0.5 text-[11px] font-bold ${statusPillClass}`}
                        >
                          {statusText}
                        </span>
                      </div>

                      <h2 className="font-display text-base font-bold leading-snug text-[#171714]">
                        {hw.title}
                      </h2>

                      {hw.description && (
                        <p className="line-clamp-3 whitespace-pre-line text-xs font-medium leading-relaxed text-[#171714]/75">
                          {hw.description}
                        </p>
                      )}
                    </div>

                    <div className="space-y-3">
                      {hw.fileUrl && (
                        <a
                          href={hw.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex min-h-11 items-center gap-2 rounded-xl bg-[#FAFAF8] px-3 py-2 text-xs font-semibold text-[#171714] transition hover:bg-[#BAE6FD]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714]"
                        >
                          <FileText className="h-4 w-4 shrink-0 text-[#171714]" aria-hidden="true" />
                          <span className="flex-1 truncate">Teacher assignment attachment</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#171714]/65" aria-hidden="true" />
                        </a>
                      )}

                      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#171714]/70">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 shrink-0 text-[#171714]" aria-hidden="true" />
                          <span className={due.overdue ? "font-bold text-[#BE123C]" : ""}>
                            {due.label}
                          </span>
                        </span>
                        {hw.createdBy?.user?.name && (
                          <span className="max-w-[150px] truncate">
                            By {hw.createdBy.user.name}
                          </span>
                        )}
                      </div>

                      <div className="border-t border-[#171714]/12 pt-3">
                        {isSubmitted ? (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-[#171714]/70">Your work:</span>
                              <a
                                href={submission!.fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-display inline-flex items-center gap-1 font-bold text-[#171714] underline decoration-[#171714]/40 underline-offset-4 hover:decoration-[#171714]"
                              >
                                View submission
                                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              </a>
                            </div>
                            {isGraded ? (
                              <div className="rounded-xl bg-[#86EFAC]/35 p-3 text-xs text-[#171714]">
                                <div className="font-display flex items-center justify-between font-bold tabular-nums">
                                  <span>Score</span>
                                  <span>
                                    {submission!.score} / {hw.totalMarks || 100}
                                  </span>
                                </div>
                                {submission!.feedback && (
                                  <p className="mt-1 font-medium leading-relaxed text-[#171714]/85">
                                    <span className="font-bold">Feedback: </span>
                                    {submission!.feedback}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <p className="text-xs font-medium text-[#171714]/65">
                                Submitted on{" "}
                                {new Date(submission!.submittedAt).toLocaleDateString("en-US", {
                                  month: "short",
                                  day: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                                . Awaiting teacher grading.
                              </p>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setSubmittingHw(hw);
                              setFileUrlInput("");
                            }}
                            className="font-display flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#171714] px-4 text-xs font-bold text-white transition hover:bg-[#171714]/90 active:scale-[0.98] sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] focus-visible:ring-offset-2"
                          >
                            <Upload className="h-4 w-4" aria-hidden="true" />
                            Submit Homework
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: STUDY MATERIALS */}
      {activeTab === "materials" && (
        <section aria-label="Study materials" className="space-y-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#171714]/60"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Search study materials by title or keyword..."
              value={matSearch}
              onChange={(e) => setMatSearch(e.target.value)}
              aria-label="Search study materials"
              className="min-h-11 w-full rounded-2xl border-[1.5px] border-[#171714] bg-white pl-10 pr-4 text-sm font-medium text-[#171714] placeholder:text-[#171714]/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] focus-visible:ring-offset-2"
            />
          </div>

          {loadingMat ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-40 animate-pulse rounded-[20px] border-[1.5px] border-[#171714]/15 bg-white"
                />
              ))}
            </div>
          ) : filteredMaterials.length === 0 ? (
            <div className="portal-task-card bg-white p-8 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border-[1.5px] border-[#171714] bg-[#C4B5FD] text-[#171714]">
                <Library className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#171714]">
                No study materials found
              </h2>
              <p className="mx-auto mt-1 max-w-md text-xs font-medium text-[#171714]/70 sm:text-sm">
                {matSearch
                  ? "No materials match your search keyword."
                  : "Your teachers haven't uploaded study materials for this class yet."}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredMaterials.map((mat) => (
                <article
                  key={mat.id}
                  className="portal-task-card flex flex-col justify-between gap-4 bg-white p-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        {mat.subject?.name && (
                          <span className="font-display mb-1.5 inline-flex items-center rounded-full border border-[#171714]/25 bg-[#BAE6FD]/60 px-2.5 py-0.5 text-[11px] font-bold text-[#171714]">
                            {mat.subject.name}
                          </span>
                        )}
                        <h3 className="font-display line-clamp-2 text-sm font-bold leading-snug text-[#171714]">
                          {mat.title}
                        </h3>
                      </div>
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-[#171714] bg-[#F5C518] text-[#171714]">
                        <FileText className="h-4 w-4" aria-hidden="true" />
                      </div>
                    </div>

                    {mat.description && (
                      <p className="line-clamp-2 text-xs font-medium text-[#171714]/70">
                        {mat.description}
                      </p>
                    )}
                  </div>

                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-[#171714]/65">
                      {mat.uploadedBy?.user?.name && `By ${mat.uploadedBy.user.name} · `}
                      {new Date(mat.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </p>

                    <div className="grid grid-cols-2 gap-2 border-t border-[#171714]/12 pt-3">
                      <a
                        href={mat.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-display inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border-[1.5px] border-[#171714] bg-white px-3 text-xs font-bold text-[#171714] transition hover:bg-[#FAFAF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        Open File
                      </a>
                      <button
                        type="button"
                        onClick={() => setActiveMaterial({ id: mat.id, title: mat.title })}
                        className="font-display inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border-[1.5px] border-[#171714] bg-[#C4B5FD] px-3 text-xs font-bold text-[#171714] transition hover:bg-[#C4B5FD]/85 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714]"
                      >
                        <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                        Discuss
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TACTILE SUBMISSION MODAL */}
      {submittingHw && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#171714]/55 p-3 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={closeSubmitModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="submit-hw-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="portal-animate-sheet w-full max-w-md rounded-[28px] border-[1.5px] border-[#171714] bg-[#FAFAF8] p-5 shadow-[0_24px_48px_-16px_rgba(23,23,20,0.4)] sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-[#171714] bg-[#F5C518] text-[#171714]">
                  <Upload className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="submit-hw-modal-title"
                    className="font-display text-lg font-bold text-[#171714]"
                  >
                    Submit Assignment
                  </h2>
                  <p className="text-xs font-semibold text-[#171714]/70">
                    {submittingHw.title} ({submittingHw.subject?.name || "Subject"})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeSubmitModal}
                aria-label="Close submit assignment dialog"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#171714] bg-white text-[#171714] transition hover:bg-[#171714] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 space-y-2">
              <label
                htmlFor="submit-file-url"
                className="font-display block text-xs font-bold uppercase tracking-wider text-[#171714]"
              >
                File Link *
              </label>
              <input
                id="submit-file-url"
                type="url"
                placeholder="https://drive.google.com/..."
                value={fileUrlInput}
                onChange={(e) => setFileUrlInput(e.target.value)}
                autoFocus
                className="min-h-11 w-full rounded-2xl border-[1.5px] border-[#171714] bg-white px-3.5 text-sm font-medium text-[#171714] placeholder:text-[#171714]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] focus-visible:ring-offset-2"
              />
              <p className="text-xs font-medium text-[#171714]/70">
                Paste a public or shareable link to your document (Google Drive, Dropbox, OneDrive, etc.).
              </p>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={closeSubmitModal}
                className="font-display min-h-11 rounded-full border-[1.5px] border-[#171714] bg-white px-5 text-sm font-bold text-[#171714] transition hover:bg-[#171714]/5 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSubmitting || !fileUrlInput.trim()}
                onClick={() => void handleConfirmSubmit()}
                className="font-display inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#171714] px-5 text-sm font-bold text-white transition hover:bg-[#171714]/90 disabled:opacity-50"
              >
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Confirm Submission
              </button>
            </div>
          </div>
        </div>
      )}

      {activeMaterial && (
        <DiscussionBoard
          studyMaterialId={activeMaterial.id}
          studyMaterialTitle={activeMaterial.title}
          isOpen={Boolean(activeMaterial)}
          onClose={() => setActiveMaterial(null)}
        />
      )}
    </div>
  );
}
