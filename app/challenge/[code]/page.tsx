"use client";

import { useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, Swords } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useOrganization } from "@/hooks/useOrganization";

export default function ChallengeInviteRedirectPage() {
  const params = useParams();
  const router = useRouter();
  const { user, isLoading: authLoading, isInitialized, checkAuth } = useAuth();
  const {
    currentOrg,
    isStudent,
    organizations,
    isLoading: orgLoading,
    hasFetchedOrganizations,
    fetchOrgs,
  } = useOrganization();

  const rawCode = typeof params?.code === "string" ? params.code.trim().toUpperCase() : "";

  useEffect(() => {
    if (!isInitialized && !authLoading) {
      void checkAuth();
    }
  }, [authLoading, checkAuth, isInitialized]);

  useEffect(() => {
    if (isInitialized && user && !hasFetchedOrganizations && !orgLoading) {
      void fetchOrgs();
    }
  }, [fetchOrgs, hasFetchedOrganizations, isInitialized, orgLoading, user]);

  const validCode = /^HNL-[A-Z0-9]{6,12}$/.test(rawCode);
  const studentSchools = organizations.filter((school) =>
    school.products?.HSMS?.roles?.some((role) => role.toUpperCase() === "STUDENT"),
  );
  const schoolSlug = (isStudent ? currentOrg?.slug : undefined) || studentSchools[0]?.slug ||
    ((user?.studentId || user?.role?.toUpperCase() === "STUDENT") && organizations.length === 1
      ? organizations[0].slug : "");

  useEffect(() => {
    if (!isInitialized || authLoading || !validCode) return;

    if (!user) {
      const callbackUrl = encodeURIComponent(`/challenge/${rawCode}`);
      router.replace(`/signin?callbackUrl=${callbackUrl}`);
      return;
    }

    if (!hasFetchedOrganizations || orgLoading) return;

    if (schoolSlug) {
      router.replace(
        `/dashboard/school/${encodeURIComponent(schoolSlug)}/student/ranks?join=${encodeURIComponent(rawCode)}`,
      );
    }
  }, [
    authLoading,
    hasFetchedOrganizations,
    isInitialized,
    orgLoading,
    rawCode,
    validCode,
    router,
    schoolSlug,
    user,
  ]);

  const fallbackMessage = useMemo(() => {
    if (!validCode) return "Invalid challenge link. Ask your friend for a fresh invite.";
    if (isInitialized && !authLoading && user && hasFetchedOrganizations && !orgLoading && !schoolSlug) {
      return "Sign in with a Hanoled student account connected to your school to join this challenge room.";
    }
    return null;
  }, [authLoading, hasFetchedOrganizations, isInitialized, orgLoading, validCode, schoolSlug, user]);

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#ECE9FC] p-4 text-[#171714]">
      <div className="w-full max-w-[420px] space-y-4 rounded-[28px] border-[1.5px] border-[#171714] bg-[#FAFAF8] p-6 text-center shadow-lg">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-[1.5px] border-[#171714] bg-[#F5C518]">
          {fallbackMessage ? (
            <Swords className="h-6 w-6 text-[#171714]" aria-hidden="true" />
          ) : (
            <Loader2 className="h-6 w-6 text-[#171714] motion-safe:animate-spin" aria-hidden="true" />
          )}
        </div>
        <div>
          <h1 className="text-lg font-bold text-[#171714]">
            {fallbackMessage ? "Student Challenge Room" : `Joining Challenge ${rawCode}…`}
          </h1>
          <p className="mt-1 text-xs font-medium text-[#171714]/70">
            {fallbackMessage ??
              "Connecting you to the locked HQB challenge lobby in your Hanoled Student Portal."}
          </p>
        </div>
        {fallbackMessage && validCode && (
          <Link
            href={`/signin?callbackUrl=${encodeURIComponent(`/challenge/${rawCode}`)}`}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#171714] px-4 py-2.5 text-sm font-bold text-white"
          >
            Sign In to Join
          </Link>
        )}
      </div>
    </div>
  );
}
