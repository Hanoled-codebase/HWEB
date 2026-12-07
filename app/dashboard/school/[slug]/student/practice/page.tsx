import { Suspense } from "react";
import { PracticeView } from "@/components/student-portal/PracticeView";

export default function StudentPracticePage() {
  return (
    <Suspense fallback={<div className="h-48 animate-pulse rounded-[24px] bg-black/5" />}>
      <PracticeView />
    </Suspense>
  );
}
