import { Suspense } from "react";
import { RanksView } from "@/components/student-portal/RanksView";

export default function StudentRanksPage() {
  return (
    <Suspense fallback={<div className="h-48 animate-pulse rounded-[24px] bg-black/5" />}>
      <RanksView />
    </Suspense>
  );
}
