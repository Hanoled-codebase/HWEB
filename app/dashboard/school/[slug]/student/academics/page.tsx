import { Suspense } from "react";
import { AcademicsView } from "@/components/student-portal/AcademicsView";

export default function StudentAcademicsPage() {
  return (
    <Suspense fallback={<div className="h-48 animate-pulse rounded-[24px] bg-black/5" />}>
      <AcademicsView />
    </Suspense>
  );
}
