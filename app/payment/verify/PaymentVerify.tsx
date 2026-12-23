"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Clock, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { apiFetch } from "@/lib/api";
import { HCORE_BASE } from "@/lib/api-endpoints";

type Outcome = "checking" | "paid" | "incomplete" | "failed" | "unknown";

// Statuses Paystack reports for a payment that may still complete.
const STILL_OPEN = new Set(["abandoned", "pending", "ongoing", "processing", "queued", "PENDING", "PARTIALLY_PAID", "reconciliation_required"]);
const MAX_POLL_RETRIES = 4;
const BASE_RETRY_MS = 2_000;
const MAX_RETRY_MS = 16_000;

/** What the payer is told for a provider status from GET /payments/verify. */
export function paymentOutcome(status: string | undefined): "paid" | "incomplete" | "failed" {
  if (status === "success") return "paid";
  if (status && STILL_OPEN.has(status)) return "incomplete";
  return "failed";
}

const COPY: Record<Exclude<Outcome, "checking">, { title: string; body: string }> = {
  paid: {
    title: "Payment received",
    body: "Your payment has been recorded. Visit your dashboard to view the invoice.",
  },
  incomplete: {
    title: "Payment awaiting confirmation",
    body: "Your payment has not been confirmed here yet. If money left your account, check the invoice before paying again.",
  },
  failed: {
    title: "Payment failed",
    body: "The provider reports this payment didn't go through. No invoice was marked paid. You can try again from the invoice.",
  },
  unknown: {
    title: "We couldn't confirm this payment here",
    body: "Check the invoice in your dashboard; it updates once the school's payment provider confirms the payment.",
  },
};

function PaymentVerifyContent({ orgSlug }: { orgSlug?: string }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const reference = searchParams.get("reference") || searchParams.get("trxref");
  const isPlatform = searchParams.get("rail") === "platform";
  const token = isPlatform ? searchParams.get("token") : null;
  const [outcome, setOutcome] = useState<Outcome>(reference && (orgSlug || token) ? "checking" : "unknown");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!reference || (!orgSlug && !token)) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller = new AbortController();
    let retries = 0;

    const scheduleRetry = () => {
      if (cancelled || retries >= MAX_POLL_RETRIES) return;
      if (typeof document !== "undefined" && document.hidden) return;
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;
      const delay = Math.min(MAX_RETRY_MS, BASE_RETRY_MS * 2 ** retries);
      retries += 1;
      timer = setTimeout(() => {
        if (!cancelled) void check();
      }, delay);
    };

    const check = async () => {
      if (cancelled) return;
      controller = new AbortController();
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]);
      try {
        const result = isPlatform && token
          ? await fetch(`${HCORE_BASE}/v1/billing/checkouts/${encodeURIComponent(reference)}/verify`, {
              method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }), signal, credentials: "omit", referrerPolicy: "no-referrer",
            }).then(async (response) => {
              if (response.status === 401 || response.status === 403) {
                throw Object.assign(new Error("Authorization required"), { status: response.status });
              }
              if (!response.ok) throw new Error("Verification unavailable");
              return response.json() as Promise<{ status?: string }>;
            })
          : await apiFetch<{ status?: string }>(`/payments/verify/${encodeURIComponent(orgSlug ?? "")}/${encodeURIComponent(reference)}`, { signal, showErrorToast: false });
        if (cancelled) return;
        const next = paymentOutcome(result.status);
        setOutcome(next);
        if (next === "incomplete") scheduleRetry();
      } catch (err) {
        if (cancelled) return;
        const status = (err as { status?: number } | null)?.status;
        setOutcome("unknown");
        if (status === 401 || status === 403) return;
        scheduleRetry();
      }
    };

    void check();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      controller.abort();
    };
  }, [reference, orgSlug, isPlatform, token, attempt]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md border-border shadow-sm">
        <CardContent className="flex flex-col items-center gap-6 p-6 text-center sm:p-10" aria-live="polite">
          {outcome === "checking" ? (
            <>
              <Loader2 className="h-12 w-12 motion-safe:animate-spin text-primary" />
              <div>
                <h1 className="text-xl font-bold text-foreground">Checking your payment</h1>
                <p className="mt-2 text-sm text-muted-foreground">Asking the payment provider for the result…</p>
              </div>
            </>
          ) : (
            <>
              {outcome === "paid" && <CheckCircle2 className="h-12 w-12 text-[#12B76A]" />}
              {outcome === "incomplete" && <Clock className="h-12 w-12 text-[#F5A623]" />}
              {outcome === "failed" && <XCircle className="h-12 w-12 text-[#F04438]" />}
              {outcome === "unknown" && <Clock className="h-12 w-12 text-muted-foreground" />}
              <div>
                <h1 className="text-xl font-bold text-foreground">{COPY[outcome].title}</h1>
                <p className="mt-2 text-sm text-muted-foreground">{COPY[outcome].body}</p>
                {reference && <p className="mt-3 break-all font-mono text-xs text-muted-foreground">Reference: {reference}</p>}
              </div>
              {outcome === "paid" && orgSlug && reference?.startsWith("SCHOOL-") && <Button asChild><Link href={`/payment/receipt/${encodeURIComponent(orgSlug)}/${encodeURIComponent(reference)}`}>View receipt</Link></Button>}
              {(outcome === "incomplete" || outcome === "unknown") && reference && (orgSlug || token) && (
                <Button onClick={() => { setOutcome("checking"); setAttempt((value) => value + 1); }}>
                  Check again
                </Button>
              )}
              <Button variant={(outcome === "paid" && orgSlug && reference?.startsWith("SCHOOL-")) || ((outcome === "incomplete" || outcome === "unknown") && reference && (orgSlug || token)) ? "outline" : "default"} onClick={() => router.push("/dashboard")}>
                Go to dashboard
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}

/** Where Paystack sends the payer back after checkout. */
export function PaymentVerify({ orgSlug }: { orgSlug?: string }) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-background p-4">
          <Loader2 className="h-12 w-12 motion-safe:animate-spin text-primary" />
        </main>
      }
    >
      <PaymentVerifyContent orgSlug={orgSlug} />
    </Suspense>
  );
}
