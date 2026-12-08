import { describe, expect, it } from "vitest";
import {
  buildSignedCbtSession,
  buildSignedPracticeSession,
  fetchHqbQuestionSet,
  fetchHqbSubjects,
  isDiagramQuestion,
  markCbtSessionConsumed,
  stripAnswerKeys,
  verifySessionToken,
  type InternalQuestionRecord,
} from "../hqb-server";

const SAMPLE_RECORDS: InternalQuestionRecord[] = [
  {
    id: "q-1",
    exam: "WAEC",
    subject: "Mathematics",
    topic: "Algebra",
    prompt: "Solve 2x = 10",
    options: ["3", "4", "5", "6"],
    correctIndex: 2,
    explanation: "10 / 2 = 5",
  },
  {
    id: "q-2",
    exam: "JAMB",
    subject: "Mathematics",
    topic: "Logarithms",
    prompt: "Evaluate log10(100)",
    options: ["1", "2", "10", "100"],
    correctIndex: 1,
    explanation: "10^2 = 100",
  },
];

describe("hqb-server zero-trust guarantees", () => {
  it("strips correctIndex and explanation from candidate DTOs", () => {
    const sanitized = stripAnswerKeys(SAMPLE_RECORDS);
    expect(sanitized).toHaveLength(2);
    for (const q of sanitized) {
      expect("correctIndex" in q).toBe(false);
      expect("correctOptionId" in q).toBe(false);
      expect("answerKey" in q).toBe(false);
      expect("explanation" in q).toBe(false);
      expect(q.options).toHaveLength(4);
    }
  });

  it("signs and verifies practice tokens and rejects tampered payloads", () => {
    const { sessionToken, questions } = buildSignedPracticeSession(SAMPLE_RECORDS);
    expect(questions).toHaveLength(2);

    const verified = verifySessionToken(sessionToken);
    expect(verified).not.toBeNull();
    expect(verified?.mode).toBe("practice");
    expect(verified?.answers).toHaveLength(2);

    // Tamper with payload segment
    const [encoded, sig] = sessionToken.split(".");
    const tampered = `${encoded.slice(0, -2)}AA.${sig}`;
    expect(verifySessionToken(tampered)).toBeNull();
  });

  it("enforces single-use replay prevention for CBT session JTIs", () => {
    const cbt = buildSignedCbtSession("ch-ogun-math", SAMPLE_RECORDS, 45);
    const verified = verifySessionToken(cbt.sessionToken);
    expect(verified?.mode).toBe("cbt");
    expect(verified?.challengeId).toBe("ch-ogun-math");
    expect(verified?.durationSeconds).toBe(45);

    const jti = verified!.jti;
    expect(markCbtSessionConsumed(jti, verified!.expiresAt)).toBe(true);
    expect(markCbtSessionConsumed(jti, verified!.expiresAt)).toBe(false);
  });

  it("loads live or local HQB questions for Mathematics and Humanities", async () => {
    const math = await fetchHqbQuestionSet({
      subject: "Mathematics",
      board: "WAEC",
      count: 4,
    });
    expect(math.records.length).toBe(4);
    expect(["hqb", "local-hqb", "fallback"]).toContain(math.source);

    const hum = await fetchHqbQuestionSet({
      subject: "Humanities",
      count: 5,
    });
    expect(hum.records.length).toBe(5);
  });

  it("filters out diagram-dependent HQB questions and resolves live HQB subjects", async () => {
    expect(isDiagramQuestion({ has_diagram: true, question_text: "Find x" })).toBe(true);
    expect(
      isDiagramQuestion({
        has_diagram: false,
        diagram_url: "https://example.com/fig.png",
        question_text: "Find x",
      }),
    ).toBe(true);
    expect(
      isDiagramQuestion({
        has_diagram: false,
        diagram_url: null,
        question_text: "In the diagram above, PQ is parallel to RS.",
      }),
    ).toBe(true);
    expect(
      isDiagramQuestion({
        has_diagram: false,
        diagram_url: null,
        question_text: "Solve for x if 3x + 6 = 21.",
      }),
    ).toBe(false);

    const { subjects } = await fetchHqbSubjects("WAEC");
    expect(subjects.length).toBeGreaterThanOrEqual(10);
    expect(subjects.some((s) => s.label === "Mathematics")).toBe(true);
    expect(subjects.some((s) => s.label === "Economics")).toBe(true);

    const econ = await fetchHqbQuestionSet({
      subject: "Economics",
      board: "WAEC",
      count: 4,
    });
    expect(econ.records.length).toBe(4);
    for (const q of econ.records) {
      expect(isDiagramQuestion({ question_text: q.prompt })).toBe(false);
    }
  });
});
