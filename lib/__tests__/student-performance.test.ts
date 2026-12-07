import { describe, expect, it } from "vitest";
import { getSubjectPerformanceSummary } from "@/lib/student-performance";
import {
  computeA4PrintScale,
  resolveGradeFromScale,
} from "@/components/results/ReportCardPrintModal";

describe("getSubjectPerformanceSummary", () => {
  it("uses normalized totalScore and maxScore when present instead of raw-summing multi-sub-assessments", () => {
    const summary = getSubjectPerformanceSummary({
      spreadsheetId: "sheet-agric",
      status: "active",
      subject: { id: "sub-agric", name: "Agriculture" },
      totalScore: 88,
      maxScore: 100,
      percentage: 88,
      assessments: [
        { name: "Classwork", total: 5, score: 5, originalIndex: 0 },
        { name: "Assignment", total: 10, score: 5, originalIndex: 1 },
        { name: "Academic Progress Test 1", total: 15, score: 11.5, originalIndex: 2 },
        { name: "Academic Progress Test 2", total: 15, score: 11.5, originalIndex: 3 },
        { name: "Academic Progress Test 3", total: 15, score: 11.5, originalIndex: 4 },
        { name: "Examination", total: 70, score: 66.5, originalIndex: 5 },
      ],
    });

    expect(summary.scored).toBe(88);
    expect(summary.possible).toBe(100);
    expect(summary.percentage).toBe(88);
    expect(summary.enteredCount).toBe(6);
    expect(summary.totalCount).toBe(6);
  });

  it("falls back to raw sum for legacy subjects without maxScore", () => {
    const summary = getSubjectPerformanceSummary({
      spreadsheetId: "sheet-legacy",
      status: "active",
      totalScore: 69,
      assessments: [
        { name: "Classwork", total: 10, score: 8, originalIndex: 0 },
        { name: "Exam", total: 70, score: 61, originalIndex: 1 },
      ],
    });

    expect(summary.scored).toBe(69);
    expect(summary.possible).toBe(80);
    expect(summary.percentage).toBe(86.25);
  });
});

describe("resolveGradeFromScale", () => {
  const pythagorasScale = [
    { grade: "A1", min: 75, max: 100 },
    { grade: "B2", min: 70, max: 74 },
    { grade: "B3", min: 65, max: 69 },
    { grade: "C4", min: 60, max: 64 },
    { grade: "C5", min: 55, max: 59 },
    { grade: "C6", min: 50, max: 54 },
    { grade: "D7", min: 45, max: 49 },
    { grade: "E8", min: 40, max: 44 },
    { grade: "F9", min: 0, max: 39 },
  ];

  const elyonScale = [
    { grade: "A1**", min: 90, max: 100 },
    { grade: "A1*", min: 85, max: 89 },
    { grade: "A1", min: 80, max: 84 },
    { grade: "B2", min: 75, max: 79 },
    { grade: "B3", min: 70, max: 74 },
    { grade: "C4", min: 65, max: 69 },
    { grade: "C5", min: 60, max: 64 },
    { grade: "C6", min: 55, max: 59 },
    { grade: "D7", min: 50, max: 54 },
    { grade: "E8", min: 40, max: 49 },
    { grade: "F9", min: 0, max: 39 },
  ];

  it("grades De-Pythagoras scores against its 9-point WAEC scale, not Elyon's scale", () => {
    expect(resolveGradeFromScale(pythagorasScale, 95)).toBe("A1");
    expect(resolveGradeFromScale(pythagorasScale, 85)).toBe("A1");
    expect(resolveGradeFromScale(pythagorasScale, 77)).toBe("A1");
    expect(resolveGradeFromScale(pythagorasScale, 71)).toBe("B2");
    expect(resolveGradeFromScale(pythagorasScale, 65)).toBe("B3");
    expect(resolveGradeFromScale(pythagorasScale, 64)).toBe("C4");
  });

  it("preserves Elyon's A1**/A1* tiers when Elyon's template scale is active", () => {
    expect(resolveGradeFromScale(elyonScale, 95)).toBe("A1**");
    expect(resolveGradeFromScale(elyonScale, 85)).toBe("A1*");
    expect(resolveGradeFromScale(elyonScale, 77)).toBe("B2");
  });
});

describe("computeA4PrintScale", () => {
  it("keeps scale at 1 when sheet already fits A4 printable area", () => {
    expect(computeA4PrintScale(740, 980)).toBe(1);
  });

  it("scales tall sheets down so all content fits strictly on 1 A4 page", () => {
    const scale = computeA4PrintScale(760, 1340);
    expect(scale).toBeLessThan(1);
    expect(scale).toBeGreaterThanOrEqual(0.45);
    expect(1340 * scale).toBeLessThanOrEqual(1072);
  });
});
