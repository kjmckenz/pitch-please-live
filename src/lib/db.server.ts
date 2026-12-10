import type { Json } from "@/integrations/supabase/types";

export interface Answer {
  question: string;
  answer: string;
}

export function check(error: { message: string } | null): void {
  if (error) {
    console.error("[db]", error.message);
    throw new Error("Something went wrong while saving. Please try again.");
  }
}

export function parseAnswers(value: Json): Answer[] {
  if (!Array.isArray(value)) return [];
  const answers: Answer[] = [];
  for (const item of value) {
    if (item && typeof item === "object" && !Array.isArray(item)) {
      const question = item["question"];
      const answer = item["answer"];
      if (typeof question === "string" && typeof answer === "string") {
        answers.push({ question, answer });
      }
    }
  }
  return answers;
}
