import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchHybridOfficialAcademics,
  fetchLiveStudentPortalBootstrap,
  invalidatePortalBootstrapCache,
} from "../student-portal-data";
import * as api from "../api";
import { cbtApi } from "../api-cbt";

afterEach(() => {
  invalidatePortalBootstrapCache();
  vi.restoreAllMocks();
});

describe("student-portal live data hydration", () => {
  it("renders Home data without waiting for the HCBT service", async () => {
    let completeExams: (() => void) | undefined;
    const pendingExams = new Promise<Awaited<ReturnType<typeof cbtApi.getAssignedExams>>>((resolve) => {
      completeExams = () => resolve({ schoolExams: [] } as Awaited<ReturnType<typeof cbtApi.getAssignedExams>>);
    });
    vi.spyOn(cbtApi, "getAssignedExams").mockReturnValue(pendingExams);
    const bootstrap = vi.spyOn(api, "apiFetch").mockResolvedValue({
      student: { id: "stu-home" }, profile: { xp: 45, streakDays: 1 },
    });
    const onCoreReady = vi.fn();
    const loading = fetchLiveStudentPortalBootstrap("greenfield", {
      identity: "stu-home", view: "home", onCoreReady,
    });
    await vi.waitFor(() => expect(onCoreReady).toHaveBeenCalledWith(expect.objectContaining({ xp: 45 })));
    expect(bootstrap).toHaveBeenCalledWith("/student/greenfield/portal/bootstrap",
      expect.objectContaining({ params: { view: "home" } }));
    completeExams?.();
    await expect(loading).resolves.toMatchObject({ studentId: "stu-home", xp: 45 });
  });

  it("hydrates from /portal/bootstrap with live XP, results editions, and HCBT assigned exams without mock fallback", async () => {
    const apiFetchSpy = vi.spyOn(api, "apiFetch").mockImplementation(async (path: string) => {
      if (path.endsWith("/portal/bootstrap")) {
        return {
          student: {
            id: "stu-1",
            firstName: "Ada",
            lastName: "Obi",
            fullName: "Ada Obi",
            initials: "AO",
            admissionNumber: "GF/2026/001",
            className: "JSS 1A",
            tier: "JSS 1–3",
            schoolName: "Greenfield Academy",
            schoolSlug: "greenfield",
          },
          profile: {
            xp: 420,
            streakDays: 5,
            level: 1,
            nextLevelXp: 500,
            totalAttempted: 20,
            totalCorrect: 16,
            overallAccuracy: 80,
            totalStudyMinutes: 45,
            badges: [{ id: "starter-10", label: "First 10 Qs", earned: true }],
            notificationPrefs: {
              examCountdowns: true,
              newScores: true,
              cbtAlerts: true,
              streakNudges: true,
              schoolNotices: true,
              quietHours: false,
            },
          },
          timetable: { days: [] },
          resultEditions: [
            {
              key: "2026/2027|First Term|END_OF_TERM",
              title: "First Term End-of-Term",
              academicTerm: "First Term",
              academicYear: "2026/2027",
              resultType: "END_OF_TERM",
              subjectCount: 1,
              isPublished: true,
              totalScore: 87,
              grade: "A1",
              position: 1,
              updatedAt: "2026-12-01T00:00:00Z",
            },
          ],
          schoolScores: [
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
          latestReportCard: {
            id: "tr-1",
            term: "First Term",
            academicYear: "2026/2027",
            resultType: "END_OF_TERM",
            totalScore: 87,
            grade: "A1",
            position: 1,
          },
          syllabusTopics: [],
          homeWeekDays: [],
          examPrepItems: [],
          trackRecord: {
            weeklyStudyData: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => ({
              day,
              mins: day === "Mon" ? 45 : 0,
              questions: day === "Mon" ? 20 : 0,
              accuracy: day === "Mon" ? 80 : 0,
              isToday: day === "Mon",
            })),
            examStrength: {
              WAEC: { board: "WAEC", attempted: 20, correct: 16, accuracy: 80 },
            },
            subjectStrength: [
              { subject: "Mathematics", attempted: 20, correct: 16, studyMinutes: 45, accuracy: 80 },
            ],
            periods: {
              weekly: {
                totalMinutes: 45,
                totalAttempted: 20,
                totalCorrect: 16,
                bars: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => ({
                  label: day,
                  mins: day === "Mon" ? 45 : 0,
                  questions: day === "Mon" ? 20 : 0,
                  accuracy: day === "Mon" ? 80 : 0,
                })),
                examStrength: {
                  WAEC: { board: "WAEC", attempted: 20, correct: 16, accuracy: 80 },
                },
                subjectStrength: [
                  { subject: "Mathematics", attempted: 20, correct: 16, studyMinutes: 45, accuracy: 80 },
                ],
              },
              monthly: {
                totalMinutes: 120,
                totalAttempted: 55,
                totalCorrect: 44,
                bars: [
                  { label: "Wk 1", mins: 30, questions: 15, accuracy: 80 },
                  { label: "Wk 2", mins: 45, questions: 20, accuracy: 80 },
                  { label: "Wk 3", mins: 45, questions: 20, accuracy: 80 },
                  { label: "This Wk", mins: 0, questions: 0, accuracy: 0 },
                ],
                examStrength: {
                  WAEC: { board: "WAEC", attempted: 55, correct: 44, accuracy: 80 },
                },
                subjectStrength: [
                  { subject: "Mathematics", attempted: 55, correct: 44, studyMinutes: 120, accuracy: 80 },
                ],
              },
              allTime: {
                totalMinutes: 300,
                totalAttempted: 150,
                totalCorrect: 120,
                bars: [
                  { label: "Nov", mins: 180, questions: 95, accuracy: 80 },
                  { label: "Dec", mins: 120, questions: 55, accuracy: 80 },
                ],
                examStrength: {
                  WAEC: { board: "WAEC", attempted: 150, correct: 120, accuracy: 80 },
                },
                subjectStrength: [
                  { subject: "Mathematics", attempted: 150, correct: 120, studyMinutes: 300, accuracy: 80 },
                ],
              },
            },
          },
          cbtChallenges: [
            {
              id: "peer-1",
              inviteCode: "HNL-TEST1234",
              title: "WAEC Math 1v1 Duel",
              shortName: "WAEC Math Duel",
              scope: "Peer",
              scopeLabel: "1v1 Friend Duel",
              examBoard: "WAEC",
              subject: "Mathematics",
              subjects: ["Mathematics"],
              tiers: "JSS 1–3 & SS 1–3",
              visibility: "invite_only",
              maxParticipants: 2,
              participantsCount: 1,
              durationSeconds: 45,
              questionsCount: 5,
              cardFillClass: "bg-[#F9A8D4]",
              entered: true,
              isPeerRoom: true,
              leaderboard: [],
            },
          ],
          schoolRanks: [],
          notifications: [],
        };
      }
      return null;
    });

    vi.spyOn(cbtApi, "getAssignedExams").mockResolvedValue({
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

    const bundle = await fetchLiveStudentPortalBootstrap("greenfield");
    expect(bundle.xp).toBe(420);
    expect(bundle.streakDays).toBe(5);
    expect(bundle.examStrength.WAEC.readiness).toBe(80);
    expect(bundle.academics.resultEditions).toHaveLength(1);
    expect(bundle.academics.resultEditions[0].isPublished).toBe(true);
    expect(bundle.academics.incomingExams).toHaveLength(1);
    expect(bundle.academics.incomingExams[0].startHref).toBe(
      "/cbt/student?examId=0f5f1a52-0000-4000-8000-0000000000e1",
    );
    expect(bundle.cbtChallenges[0].inviteCode).toBe("HNL-TEST1234");
    expect(bundle.cbtChallenges[0].isPeerRoom).toBe(true);
    expect(bundle.trackRecordPeriods.weekly.totalMinutes).toBe(45);
    expect(bundle.trackRecordPeriods.monthly.totalMinutes).toBe(120);
    expect(bundle.trackRecordPeriods.allTime.totalMinutes).toBe(300);
    expect(bundle.trackRecordPeriods.monthly.bars).toHaveLength(4);

    // Second call within 60s TTL serves from cache without extra API hit
    await fetchLiveStudentPortalBootstrap("greenfield");
    expect(apiFetchSpy).toHaveBeenCalledTimes(1);
  });

  it("degrades gracefully to legacy live endpoints when /portal/bootstrap is unavailable", async () => {
    vi.spyOn(api, "apiFetch").mockImplementation(async (path: string) => {
      if (path.endsWith("/portal/bootstrap") || path.endsWith("/timetable")) {
        throw new Error("Not found");
      }
      if (path.endsWith("/results/editions")) {
        return { editions: [] };
      }
      if (path.endsWith("/results")) {
        return {
          student: { id: "stu-1", firstName: "Ada", lastName: "Obi" },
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

    vi.spyOn(cbtApi, "getAssignedExams").mockResolvedValue({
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
    expect(data.dataSource).toBe("live");
    expect(data.incomingExams).toHaveLength(1);
    expect(data.schoolScores).toHaveLength(3);
    expect(data.reportCards["1st Term"].average).toBe("87.0%");
    expect(data.timetable.Mon).toEqual([]);
  });
});
