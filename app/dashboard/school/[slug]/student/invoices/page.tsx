"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { PortalHeader } from "@/components/student-portal/PortalHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrganization } from "@/hooks/useOrganization";
import { apiFetch } from "@/lib/api";
import { invoiceStatusLabel, termLabel } from "@/lib/finance";
import { cn } from "@/lib/utils";

type InvoiceItem = {
  id: string;
  description: string;
  amount: number;
  discountRate: number;
};

type Payment = {
  id: string;
  amount: number;
  status: string;
};

type Invoice = {
  id: string;
  academicTerm: string;
  status: string;
  dueDate: string | null;
  items: InvoiceItem[];
  payments: Payment[];
  balance: number;
};

function computeInvoiceAmounts(inv: Invoice) {
  const total = inv.items.reduce(
    (s, i) => s + Number(i.amount) * (1 - Number(i.discountRate || 0) / 100),
    0,
  );
  const paid = inv.payments.reduce((s, p) => s + Number(p.amount), 0);
  const balance = Math.max(0, total - paid);
  const isPaid = inv.status === "PAID" || balance <= 0;
  return { total, paid, balance, isPaid };
}

function StudentPortalInvoicesView({
  invoices,
  loading,
  payingId,
  onPay,
}: {
  invoices: Invoice[];
  loading: boolean;
  payingId: string | null;
  onPay: (invoiceId: string) => void;
}) {
  const totals = useMemo(() => {
    let totalOutstanding = 0;
    let totalPaid = 0;
    let paidCount = 0;
    for (const inv of invoices) {
      const amounts = computeInvoiceAmounts(inv);
      totalOutstanding += amounts.balance;
      totalPaid += amounts.paid;
      if (amounts.isPaid) paidCount += 1;
    }
    return { totalOutstanding, totalPaid, paidCount };
  }, [invoices]);

  return (
    <div className="portal-animate-view space-y-5">
      <PortalHeader
        title="Invoices"
        subtitle="School fees & payment status"
        icon="receipt"
        iconBgClass="bg-[#BAE6FD]"
      />

      {!loading && invoices.length > 0 && (
        <section
          aria-label="Fee balance overview"
          className="rounded-[24px] border-[1.5px] border-[#171714] bg-[#171714] p-5 text-white"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-white/75">
                Outstanding balance
              </p>
              <p className="font-display mt-1 text-2xl font-bold text-[#F5C518] tabular-nums sm:text-3xl">
                ₦{totals.totalOutstanding.toLocaleString()}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="text-right">
                <p className="text-xs font-semibold text-white/75">Total paid</p>
                <p className="font-display text-base font-bold text-[#86EFAC] tabular-nums">
                  ₦{totals.totalPaid.toLocaleString()}
                </p>
              </div>
              <span className="font-display rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-bold text-white tabular-nums">
                {totals.paidCount}/{invoices.length} Paid
              </span>
            </div>
          </div>
        </section>
      )}

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-[20px] border-[1.5px] border-[#171714]/15 bg-white"
            />
          ))}
        </div>
      ) : invoices.length === 0 ? (
        <div className="portal-task-card bg-white p-10 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border-[1.5px] border-[#171714] bg-[#86EFAC] text-[#171714]">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="font-display text-lg font-bold text-[#171714]">
            No invoices found
          </h2>
          <p className="mt-1 text-xs font-medium text-[#171714]/70 sm:text-sm">
            When your school issues term fees, your invoices will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {invoices.map((inv) => {
            const { total, paid, balance, isPaid } = computeInvoiceAmounts(inv);
            const stripClass = isPaid
              ? "bg-[#86EFAC]"
              : balance < total
                ? "bg-[#F5C518]"
                : "bg-[#F9A8D4]";
            const badgeClass = isPaid
              ? "bg-[#86EFAC] text-[#171714]"
              : inv.status === "PARTIALLY_PAID"
                ? "bg-[#F5C518] text-[#171714]"
                : "bg-[#F9A8D4] text-[#171714]";

            return (
              <article
                key={inv.id}
                className="portal-task-card overflow-hidden bg-white"
              >
                <div className={`h-2 w-full border-b border-[#171714] ${stripClass}`} />
                <div className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-base font-bold text-[#171714] sm:text-lg">
                        {termLabel(inv.academicTerm)}
                      </h2>
                      <span
                        className={`font-display rounded-full border border-[#171714] px-2.5 py-0.5 text-[11px] font-bold ${badgeClass}`}
                      >
                        {invoiceStatusLabel(inv.status)}
                      </span>
                    </div>
                    {inv.dueDate && (
                      <p className="text-xs font-semibold text-[#171714]/70 tabular-nums">
                        Due: {new Date(inv.dueDate).toLocaleDateString()}
                      </p>
                    )}
                  </div>

                  {/* Fee items */}
                  <div className="mt-4 divide-y divide-[#171714]/10 border-t border-[#171714]/12">
                    {inv.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 py-2.5 text-sm"
                      >
                        <span className="font-medium text-[#171714]/80">
                          {item.description}
                        </span>
                        <span className="font-semibold text-[#171714] tabular-nums">
                          ₦{Number(item.amount).toLocaleString()}
                          {Number(item.discountRate) > 0 && (
                            <span className="ml-1.5 rounded-full bg-[#86EFAC]/60 px-2 py-0.5 text-[11px] font-bold text-[#171714]">
                              -{item.discountRate}%
                            </span>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Summary footer */}
                  <div className="mt-3 flex flex-wrap items-end justify-between gap-4 border-t-[1.5px] border-[#171714]/15 pt-3">
                    {!isPaid ? (
                      <div className="flex items-center gap-6">
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-wide text-[#171714]/65">
                            Paid
                          </p>
                          <p className="font-display text-sm font-bold text-[#15803D] tabular-nums">
                            ₦{paid.toLocaleString()}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-wide text-[#171714]/65">
                            Balance
                          </p>
                          <p className="font-display text-sm font-bold text-[#BE123C] tabular-nums">
                            ₦{balance.toLocaleString()}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <span className="font-display inline-flex items-center gap-1.5 rounded-full border border-[#171714]/25 bg-[#86EFAC]/55 px-3 py-1 text-xs font-bold text-[#171714]">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Fully paid
                      </span>
                    )}

                    <div className="text-right">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-[#171714]/65">
                        Total
                      </p>
                      <p className="font-display text-xl font-bold text-[#171714] tabular-nums">
                        ₦{total.toLocaleString()}
                      </p>
                    </div>
                  </div>

                  {!isPaid && (
                    <div className="mt-4 flex justify-end">
                      <button
                        type="button"
                        onClick={() => onPay(inv.id)}
                        disabled={payingId === inv.id}
                        className="font-display inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#171714] px-6 text-sm font-bold text-white transition hover:bg-[#171714]/90 active:scale-95 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171714] focus-visible:ring-offset-2"
                      >
                        {payingId === inv.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <ExternalLink className="h-4 w-4" aria-hidden="true" />
                        )}
                        Pay Now
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!loading && invoices.length > 0 && (
        <div className="flex items-start gap-3 rounded-[20px] border-[1.5px] border-[#171714] bg-[#BAE6FD]/45 p-4 text-sm text-[#171714]">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#171714]" aria-hidden="true" />
          <div>
            <p className="font-display font-bold">Payment Information</p>
            <p className="mt-0.5 text-xs font-medium leading-relaxed text-[#171714]/80 sm:text-sm">
              Payments are processed securely via Paystack. You will be redirected to
              the Paystack checkout page to complete your payment. After successful
              payment, your invoice status will update automatically.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function StudentInvoicesPage() {
  const { currentOrg, isStudent } = useOrganization();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [payingId, setPayingId] = useState<string | null>(null);

  useEffect(() => {
    if (!currentOrg) return;
    let active = true;
    const slug = currentOrg.slug;

    void (async () => {
      try {
        const data = await apiFetch<Invoice[]>(`/billing/${slug}/my-invoices`);
        if (active) setInvoices(Array.isArray(data) ? data : []);
      } catch {
        /* apiFetch handles toast */
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [currentOrg]);

  async function handlePay(invoiceId: string) {
    if (!currentOrg) return;
    setPayingId(invoiceId);
    try {
      const res = await apiFetch<{ authorizationUrl: string; reference: string }>(
        `/payments/init/${currentOrg.slug}`,
        { method: "POST", body: JSON.stringify({ invoiceId }) },
      );
      window.location.assign(res.authorizationUrl);
    } catch {
      /* apiFetch handles toast */
    } finally {
      setPayingId(null);
    }
  }

  if (!currentOrg) return null;

  if (isStudent) {
    return (
      <StudentPortalInvoicesView
        invoices={invoices}
        loading={loading}
        payingId={payingId}
        onPay={(id) => void handlePay(id)}
      />
    );
  }

  return (
    <div className="min-h-full bg-slate-50/60 pb-10">
      <div className="mx-auto flex max-w-4xl flex-col gap-4 md:gap-6 md:px-6 md:py-8 lg:px-8">
        <div className="hidden md:block">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            My Invoices
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            View and pay your school fees.
          </p>
        </div>

        {loading ? (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-32 w-full rounded-xl" />
            ))}
          </div>
        ) : invoices.length === 0 ? (
          <Card className="border-dashed border-slate-300">
            <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
              <CheckCircle2 className="h-12 w-12 text-emerald-300" />
              <p className="text-sm text-slate-500">No invoices found.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {invoices.map((inv) => {
              const { total, paid, balance, isPaid } = computeInvoiceAmounts(inv);

              return (
                <Card key={inv.id} className="overflow-hidden border-slate-200 shadow-sm">
                  <div
                    className={cn(
                      "h-1",
                      isPaid
                        ? "bg-emerald-500"
                        : balance < total
                          ? "bg-amber-500"
                          : "bg-rose-500",
                    )}
                  />
                  <CardContent className="p-5">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-slate-900">
                        {termLabel(inv.academicTerm)}
                      </h3>
                      <Badge
                        variant="outline"
                        className={cn(
                          "rounded-full px-2 py-0 text-xs",
                          isPaid
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : inv.status === "PARTIALLY_PAID"
                              ? "border-amber-200 bg-amber-50 text-amber-700"
                              : "border-rose-200 bg-rose-50 text-rose-700",
                        )}
                      >
                        {invoiceStatusLabel(inv.status)}
                      </Badge>
                    </div>

                    {inv.dueDate && (
                      <p className="mt-1 text-xs text-slate-500">
                        Due: {new Date(inv.dueDate).toLocaleDateString()}
                      </p>
                    )}

                    <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
                      {inv.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between py-2.5 text-sm"
                        >
                          <span className="text-slate-600">{item.description}</span>
                          <span className="font-medium text-slate-900 tabular-nums">
                            ₦{Number(item.amount).toLocaleString()}
                            {Number(item.discountRate) > 0 && (
                              <span className="ml-1 text-xs text-emerald-600">
                                (-{item.discountRate}%)
                              </span>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-3 flex items-end justify-between gap-4 border-t border-slate-200 pt-3">
                      {!isPaid ? (
                        <div className="flex items-center gap-6">
                          <div>
                            <p className="text-xs uppercase tracking-wide text-slate-500">
                              Paid
                            </p>
                            <p className="text-sm font-semibold text-emerald-600 tabular-nums">
                              ₦{paid.toLocaleString()}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs uppercase tracking-wide text-slate-500">
                              Balance
                            </p>
                            <p
                              className={cn(
                                "text-sm font-bold tabular-nums",
                                balance > 0 ? "text-rose-600" : "text-slate-900",
                              )}
                            >
                              ₦{balance.toLocaleString()}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div />
                      )}

                      <div className="text-right">
                        <p className="text-xs uppercase tracking-wide text-slate-500">
                          Total
                        </p>
                        <p className="text-xl font-bold text-slate-900 tabular-nums">
                          ₦{total.toLocaleString()}
                        </p>
                      </div>
                    </div>

                    {!isPaid && (
                      <div className="mt-4 flex justify-end">
                        <Button
                          onClick={() => void handlePay(inv.id)}
                          disabled={payingId === inv.id}
                          className="bg-blue-600 hover:bg-blue-700"
                        >
                          {payingId === inv.id ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          ) : (
                            <ExternalLink className="mr-2 h-4 w-4" />
                          )}
                          Pay Now
                        </Button>
                      </div>
                    )}

                    {isPaid && (
                      <div className="mt-4 flex items-center gap-2 text-sm text-emerald-600">
                        <CheckCircle2 className="h-4 w-4" />
                        <span className="font-medium">Fully paid</span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {!loading && invoices.length > 0 && (
          <Card className="border-amber-200 bg-amber-50">
            <CardContent className="flex items-start gap-3 p-4">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div className="text-sm text-amber-800">
                <p className="font-medium">Payment Information</p>
                <p className="mt-1 text-amber-700">
                  Payments are processed securely via Paystack. You will be
                  redirected to the Paystack checkout page to complete your
                  payment. After successful payment, your invoice status will
                  update automatically.
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
