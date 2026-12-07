"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import {
  BookMarked,
  BookOpen,
  Clock,
  ExternalLink,
  Library,
  Loader2,
  MessageSquare,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { DiscussionBoard } from "@/components/dashboard/DiscussionBoard";
import { PortalHeader } from "@/components/student-portal/PortalHeader";
import { useOrganization } from "@/hooks/useOrganization";
import { apiFetch } from "@/lib/api";

type LibraryBook = {
  id: string;
  title: string;
  author: string | null;
  isbn: string | null;
  category: string | null;
  totalCopies: number;
  availableCopies: number;
};

type StudyMaterial = {
  id: string;
  title: string;
  description: string | null;
  fileUrl: string;
  fileType: string | null;
  tags: string[];
  subject: { id: string; name: string } | null;
  uploadedBy: { user: { name: string } } | null;
  createdAt: string;
};

type LoanReservation = {
  id: string;
  bookId: string;
  status: string;
  requestDate: string;
  approvedDate: string | null;
  dueDate: string | null;
  returnedDate: string | null;
  book: { id: string; title: string; author: string | null };
};

type LibraryTab = "books" | "materials" | "loans";

const LOAN_STATUS_STYLE: Record<string, { label: string; bgClass: string }> = {
  pending: { label: "Pending", bgClass: "bg-[#F5C518] text-[#171714]" },
  approved: { label: "Approved", bgClass: "bg-[#BAE6FD] text-[#171714]" },
  borrowed: { label: "Borrowed", bgClass: "bg-[#C4B5FD] text-[#171714]" },
  returned: { label: "Returned", bgClass: "bg-[#86EFAC] text-[#171714]" },
  cancelled: { label: "Cancelled", bgClass: "bg-[#F9A8D4] text-[#171714]" },
};

export default function StudentLibraryPage() {
  const params = useParams();
  const slug = params.slug as string;
  const { currentStudent } = useOrganization();
  const studentId = currentStudent?.id;
  const classLevelId = currentStudent?.classLevel?.id;

  const [activeTab, setActiveTab] = useState<LibraryTab>("books");
  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [loans, setLoans] = useState<LoanReservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [requestingId, setRequestingId] = useState<string | null>(null);
  const [activeMaterial, setActiveMaterial] = useState<{ id: string; title: string } | null>(null);

  const loadLibraryData = useCallback(async () => {
    const [booksData, loansData, classMaterials, generalMaterials] = await Promise.all([
      apiFetch<LibraryBook[]>(`/${slug}/library`).catch(() => []),
      studentId
        ? apiFetch<LoanReservation[]>(`/${slug}/my-loans/${studentId}`).catch(() => [])
        : Promise.resolve([]),
      classLevelId
        ? apiFetch<StudyMaterial[]>(`/${slug}/study-materials`, {
            params: { classLevelId },
          }).catch(() => [])
        : Promise.resolve([]),
      apiFetch<StudyMaterial[]>(`/${slug}/study-materials`, {
        params: { general: true },
      }).catch(() => []),
    ]);

    const combinedMaterials = [
      ...(Array.isArray(classMaterials) ? classMaterials : []),
      ...(Array.isArray(generalMaterials) ? generalMaterials : []),
    ];
    const uniqueMaterials = Array.from(
      new Map(combinedMaterials.map((item) => [item.id, item])).values(),
    );

    return {
      books: Array.isArray(booksData) ? booksData : [],
      loans: Array.isArray(loansData) ? loansData : [],
      materials: uniqueMaterials,
    };
  }, [slug, studentId, classLevelId]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const result = await loadLibraryData();
        if (!active) return;
        setBooks(result.books);
        setLoans(result.loans);
        setMaterials(result.materials);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadLibraryData]);

  const handleRequest = async (bookId: string) => {
    if (!studentId) {
      toast.error("Student profile not loaded");
      return;
    }
    setRequestingId(bookId);
    try {
      await apiFetch(`/${slug}/library/${bookId}/request`, {
        method: "POST",
        body: JSON.stringify({ studentId }),
      });
      toast.success("Book requested successfully");
      const refreshed = await loadLibraryData();
      setBooks(refreshed.books);
      setLoans(refreshed.loans);
    } catch {
      // apiFetch handles toast feedback
    } finally {
      setRequestingId(null);
    }
  };

  const query = search.trim().toLowerCase();

  const filteredBooks = useMemo(() => {
    if (!query) return books;
    return books.filter(
      (b) =>
        b.title.toLowerCase().includes(query) ||
        Boolean(b.author?.toLowerCase().includes(query)) ||
        Boolean(b.category?.toLowerCase().includes(query)),
    );
  }, [books, query]);

  const filteredMaterials = useMemo(() => {
    if (!query) return materials;
    return materials.filter(
      (m) =>
        m.title.toLowerCase().includes(query) ||
        Boolean(m.subject?.name?.toLowerCase().includes(query)) ||
        Boolean(m.description?.toLowerCase().includes(query)),
    );
  }, [materials, query]);

  const filteredLoans = useMemo(() => {
    if (!query) return loans;
    return loans.filter(
      (l) =>
        l.book.title.toLowerCase().includes(query) ||
        l.status.toLowerCase().includes(query),
    );
  }, [loans, query]);

  const activeLoansCount = useMemo(
    () =>
      loans.filter(
        (l) => l.status === "borrowed" || l.status === "approved" || l.status === "pending",
      ).length,
    [loans],
  );

  return (
    <div className="portal-animate-view space-y-5">
      <PortalHeader
        title="Library"
        subtitle="Books, loans & study resources"
        icon="library"
        iconBgClass="bg-[#86EFAC]"
      />

      {/* Tactile 3-tab switcher */}
      <div
        role="tablist"
        aria-label="Library sections"
        className="grid grid-cols-3 gap-1 rounded-full border-[1.5px] border-[#171714] bg-white p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "books"}
          onClick={() => setActiveTab("books")}
          className={`font-display flex min-h-11 items-center justify-center gap-1.5 rounded-full px-2 text-xs font-bold transition sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] ${
            activeTab === "books"
              ? "bg-[#171714] text-white"
              : "text-[#171714]/75 hover:bg-[#FAFAF8] hover:text-[#171714]"
          }`}
        >
          <span>Books</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
              activeTab === "books"
                ? "bg-[#86EFAC] text-[#171714]"
                : "bg-[#171714]/10 text-[#171714]"
            }`}
          >
            {books.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "materials"}
          onClick={() => setActiveTab("materials")}
          className={`font-display flex min-h-11 items-center justify-center gap-1.5 rounded-full px-2 text-xs font-bold transition sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] ${
            activeTab === "materials"
              ? "bg-[#171714] text-white"
              : "text-[#171714]/75 hover:bg-[#FAFAF8] hover:text-[#171714]"
          }`}
        >
          <span className="truncate">Materials</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
              activeTab === "materials"
                ? "bg-[#C4B5FD] text-[#171714]"
                : "bg-[#171714]/10 text-[#171714]"
            }`}
          >
            {materials.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "loans"}
          onClick={() => setActiveTab("loans")}
          className={`font-display flex min-h-11 items-center justify-center gap-1.5 rounded-full px-2 text-xs font-bold transition sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] ${
            activeTab === "loans"
              ? "bg-[#171714] text-white"
              : "text-[#171714]/75 hover:bg-[#FAFAF8] hover:text-[#171714]"
          }`}
        >
          <span className="truncate">My Loans</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
              activeTab === "loans"
                ? "bg-[#F5C518] text-[#171714]"
                : activeLoansCount > 0
                  ? "bg-[#F5C518] text-[#171714]"
                  : "bg-[#171714]/10 text-[#171714]"
            }`}
          >
            {loans.length}
          </span>
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#171714]/60"
          aria-hidden="true"
        />
        <input
          type="search"
          placeholder={
            activeTab === "books"
              ? "Search books by title, author, or category..."
              : activeTab === "materials"
                ? "Search study materials by title or subject..."
                : "Search your loan requests..."
          }
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search library"
          className="min-h-11 w-full rounded-2xl border-[1.5px] border-[#171714] bg-white pl-10 pr-4 text-sm font-medium text-[#171714] placeholder:text-[#171714]/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] focus-visible:ring-offset-2"
        />
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-[20px] border-[1.5px] border-[#171714]/15 bg-white"
            />
          ))}
        </div>
      ) : activeTab === "books" ? (
        <section aria-label="Library catalog">
          {filteredBooks.length === 0 ? (
            <div className="portal-task-card bg-white p-8 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border-[1.5px] border-[#171714] bg-[#BAE6FD] text-[#171714]">
                <BookOpen className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#171714]">
                No books found
              </h2>
              <p className="mt-1 text-xs font-medium text-[#171714]/70 sm:text-sm">
                {search ? "Try a different search term." : "No books in the library yet."}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredBooks.map((book) => {
                const isAvailable = book.availableCopies > 0;
                const isRequesting = requestingId === book.id;

                return (
                  <article
                    key={book.id}
                    className="portal-task-card flex flex-col justify-between gap-4 bg-white p-4 sm:p-5"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <h2 className="font-display line-clamp-2 text-base font-bold leading-snug text-[#171714]">
                          {book.title}
                        </h2>
                        {book.author && (
                          <p className="mt-0.5 truncate text-xs font-semibold text-[#171714]/70">
                            by {book.author}
                          </p>
                        )}
                      </div>
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-[#171714] bg-[#BAE6FD] text-[#171714]">
                        <BookMarked className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </div>

                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-1.5">
                        {book.category && (
                          <span className="font-display inline-flex items-center rounded-full border border-[#171714]/25 bg-[#FAFAF8] px-2.5 py-0.5 text-[11px] font-bold text-[#171714]">
                            {book.category}
                          </span>
                        )}
                        <span
                          className={`font-display inline-flex items-center rounded-full border border-[#171714]/25 px-2.5 py-0.5 text-[11px] font-bold text-[#171714] tabular-nums ${
                            isAvailable ? "bg-[#86EFAC]/60" : "bg-[#F9A8D4]/60"
                          }`}
                        >
                          {book.availableCopies} / {book.totalCopies} available
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={!isAvailable || isRequesting}
                        onClick={() => void handleRequest(book.id)}
                        className="font-display flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#171714] px-4 text-xs font-bold text-white transition hover:bg-[#171714]/90 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-[#171714]/25 disabled:text-[#171714]/65 sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] focus-visible:ring-offset-2"
                      >
                        {isRequesting ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            Requesting...
                          </>
                        ) : !isAvailable ? (
                          "Unavailable"
                        ) : (
                          "Request Loan"
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : activeTab === "materials" ? (
        <section aria-label="Study materials">
          {filteredMaterials.length === 0 ? (
            <div className="portal-task-card bg-white p-8 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border-[1.5px] border-[#171714] bg-[#C4B5FD] text-[#171714]">
                <Library className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#171714]">
                No study materials yet
              </h2>
              <p className="mt-1 text-xs font-medium text-[#171714]/70 sm:text-sm">
                {search
                  ? "No study materials match your search."
                  : "Resources uploaded by your teachers will show up here."}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredMaterials.map((material) => (
                <article
                  key={material.id}
                  className="portal-task-card flex flex-col justify-between gap-4 bg-white p-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        {material.subject?.name && (
                          <span className="font-display mb-1.5 inline-flex items-center rounded-full border border-[#171714]/25 bg-[#C4B5FD]/60 px-2.5 py-0.5 text-[11px] font-bold text-[#171714]">
                            {material.subject.name}
                          </span>
                        )}
                        <h2 className="font-display line-clamp-2 text-sm font-bold leading-snug text-[#171714]">
                          {material.title}
                        </h2>
                      </div>
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-[#171714] bg-[#86EFAC] text-[#171714]">
                        <Library className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </div>
                    {material.uploadedBy?.user?.name && (
                      <p className="text-xs font-semibold text-[#171714]/65">
                        By {material.uploadedBy.user.name}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 border-t border-[#171714]/12 pt-3">
                    <a
                      href={material.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-display inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border-[1.5px] border-[#171714] bg-white px-3 text-xs font-bold text-[#171714] transition hover:bg-[#FAFAF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      Open File
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveMaterial({ id: material.id, title: material.title })
                      }
                      className="font-display inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border-[1.5px] border-[#171714] bg-[#F5C518] px-3 text-xs font-bold text-[#171714] transition hover:bg-[#F5C518]/85 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714]"
                    >
                      <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                      Discuss
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section aria-label="My book loans" className="space-y-3">
          {filteredLoans.length === 0 ? (
            <div className="portal-task-card bg-white p-8 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border-[1.5px] border-[#171714] bg-[#F5C518] text-[#171714]">
                <Clock className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#171714]">
                No loan requests yet
              </h2>
              <p className="mt-1 text-xs font-medium text-[#171714]/70 sm:text-sm">
                {search
                  ? "No loan records match your search."
                  : "Request a book from the catalog to track its approval and due date here."}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {activeLoansCount > 0 && (
                <p className="font-display text-xs font-bold text-[#171714]/75 tabular-nums">
                  {activeLoansCount} active request{activeLoansCount !== 1 ? "s" : ""}
                </p>
              )}
              {filteredLoans.map((loan) => {
                const badge = LOAN_STATUS_STYLE[loan.status] ?? {
                  label: loan.status,
                  bgClass: "bg-[#FAFAF8] text-[#171714]",
                };

                return (
                  <article
                    key={loan.id}
                    className="portal-task-card flex flex-wrap items-center justify-between gap-3 bg-white p-4"
                  >
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display truncate text-sm font-bold text-[#171714] sm:text-base">
                        {loan.book.title}
                      </h3>
                      <p className="mt-0.5 text-xs font-semibold text-[#171714]/65 tabular-nums">
                        Requested {new Date(loan.requestDate).toLocaleDateString()}
                        {loan.dueDate &&
                          ` · Due ${new Date(loan.dueDate).toLocaleDateString()}`}
                      </p>
                    </div>
                    <span
                      className={`font-display shrink-0 rounded-full border border-[#171714] px-3 py-1 text-xs font-bold ${badge.bgClass}`}
                    >
                      {badge.label}
                    </span>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeMaterial && (
        <DiscussionBoard
          studyMaterialId={activeMaterial.id}
          studyMaterialTitle={activeMaterial.title}
          isOpen={activeMaterial !== null}
          onClose={() => setActiveMaterial(null)}
        />
      )}
    </div>
  );
}
