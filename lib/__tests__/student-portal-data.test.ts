import { describe, expect, it, vi } from "vitest";
import { fetchHybridOfficialAcademics } from "../student-portal-data";
import * as api from "../api";
import { cbtApi } from "../api-cbt";

describe("fetchHybridOfficialAcademics", () => {
  it("maps live HCBT assigned exams with Start href and falls back cleanly on missing timetable", async () => {
    const apiFetchSpy = vi.spyOn(api, "apiFetch").mockImplementation(async (path: string) => {
      if (path.endsWith("/timetable")) {
        throw new Error("Not found");
      }
      if (path.endsWith("/results")) {
        return {
          student: {
            id: "stu-1",
            firstName: "Ada",
            lastName: "Obi",
            classLevel: { id: "jss1a", name: "JSS 1A", level: 1 },
          },
          subjects: [
            {
              spreadsheetId: "sheet-maths",
              subject: { id: "maths", name: "Mathematics" },
              totalScore: 87,
              assessments: [
                { name: "CA 1", total: 20, score: 17, percentage: 85 },
                { name: "CA 2", total: 20, score: 18, percentage: 90 },
                { name: "Exam", total: 60, score: 52, percentage: 86.7 },
              ],
            },
          ],
          termResults: [],
        };
      }
      return null;
    });

    const cbtSpy = vi.spyOn(cbtApi, "getAssignedExams").mockResolvedValue({
      schoolExams: [
        {
          id: "0f5f1a52-0000-4000-8000-0000000000e1",
          title: "JSS 1 Mathematics — First Term Test",
          description: null,
          duration: 20,
          totalQuestions: 2,
          passMark: 50,
          myResult: null,
        },
      ],
      ssceExams: [],
    });

    const data = await fetchHybridOfficialAcademics("greenfield");
    expect(data.dataSource).toBe("hybrid");
    expect(data.incomingExams).toHaveLength(1);
    expect(data.incomingExams[0].title).toBe("JSS 1 Mathematics — First Term Test");
    expect(data.incomingExams[0].isLiveAssigned).toBe(true);
    expect(data.incomingExams[0].startHref).toBe(
      "/cbt/student?examId=0f5f1a52-0000-4000-8000-0000000000e1"
    );
    expect(data.schoolScores).toHaveLength(3);
    expect(data.reportCards["2nd Term"].average).toBe("87.0%");

    apiFetchSpy.mockRestore();
    cbtSpy.mockRestore();
  });
});
