import { describe, it, expect } from "vitest";
import {
  calcQuestionXP,
  calcTotalQuizXP,
  calcFlatQuestionXP,
  calcTotalFlatQuizXP,
  QuizQuestion,
  QuizAnswer,
} from "../lib/quiz-xp";

const question: QuizQuestion = {
  question: "2+2?",
  options: ["3", "4"],
  correct_index: 1,
  xp: 10,
};

describe("calcQuestionXP (classic — time-decayed)", () => {
  it("awards full XP when answered within 20s", () => {
    const answer: QuizAnswer = { question_index: 0, chosen_index: 1, time_elapsed: 10 };
    expect(calcQuestionXP(question, answer)).toBe(10);
  });

  it("decays XP linearly between 20s and 60s", () => {
    const answer: QuizAnswer = { question_index: 0, chosen_index: 1, time_elapsed: 40 };
    const xp = calcQuestionXP(question, answer);
    expect(xp).toBeLessThan(10);
    expect(xp).toBeGreaterThan(1);
  });

  it("awards 0 for a wrong answer regardless of speed", () => {
    const answer: QuizAnswer = { question_index: 0, chosen_index: 0, time_elapsed: 5 };
    expect(calcQuestionXP(question, answer)).toBe(0);
  });

  it("awards 0 for an unanswered question", () => {
    const answer: QuizAnswer = { question_index: 0, chosen_index: null, time_elapsed: 60 };
    expect(calcQuestionXP(question, answer)).toBe(0);
  });
});

describe("calcFlatQuestionXP (Build with AI — no time decay)", () => {
  it("awards full XP answered quickly", () => {
    const answer: QuizAnswer = { question_index: 0, chosen_index: 1, time_elapsed: 5 };
    expect(calcFlatQuestionXP(question, answer)).toBe(10);
  });

  it("still awards full XP answered slowly (past where classic would decay)", () => {
    const answer: QuizAnswer = { question_index: 0, chosen_index: 1, time_elapsed: 45 };
    expect(calcFlatQuestionXP(question, answer)).toBe(10);
  });

  it("awards 0 for a wrong answer", () => {
    const answer: QuizAnswer = { question_index: 0, chosen_index: 0, time_elapsed: 5 };
    expect(calcFlatQuestionXP(question, answer)).toBe(0);
  });

  it("awards 0 for an unanswered question", () => {
    const answer: QuizAnswer = { question_index: 0, chosen_index: null, time_elapsed: 60 };
    expect(calcFlatQuestionXP(question, answer)).toBe(0);
  });
});

describe("calcTotalFlatQuizXP", () => {
  it("sums flat XP across multiple questions", () => {
    const questions: QuizQuestion[] = [
      { question: "Q1", options: ["a", "b"], correct_index: 0, xp: 5 },
      { question: "Q2", options: ["a", "b"], correct_index: 1, xp: 5 },
    ];
    const answers: QuizAnswer[] = [
      { question_index: 0, chosen_index: 0, time_elapsed: 55 }, // correct, slow
      { question_index: 1, chosen_index: 0, time_elapsed: 2 }, // wrong, fast
    ];
    expect(calcTotalFlatQuizXP(questions, answers)).toBe(5);
  });
});

describe("calcTotalQuizXP (classic, sanity check)", () => {
  it("sums decayed XP across multiple questions", () => {
    const questions: QuizQuestion[] = [
      { question: "Q1", options: ["a", "b"], correct_index: 0, xp: 5 },
      { question: "Q2", options: ["a", "b"], correct_index: 1, xp: 5 },
    ];
    const answers: QuizAnswer[] = [
      { question_index: 0, chosen_index: 0, time_elapsed: 10 },
      { question_index: 1, chosen_index: 0, time_elapsed: 10 }, // wrong
    ];
    expect(calcTotalQuizXP(questions, answers)).toBe(5);
  });
});
