// Short-answer questions the audience sees for a live pitch. Each pitch gets a small
// set, rotated by its place in the running order so the room is not asked the same
// three questions all night.

export const QUESTIONS_PER_PITCH = 3;

export const QUESTION_BANK: readonly string[] = [
  "What have you learned?",
  "What do you want more information about?",
  "What can benefit from additional clarity?",
  "What stood out to you most?",
  "Who do you think needs this the most?",
  "What is the one thing you would change?",
  "What would make you want to try this?",
  "What question is still on your mind?",
  "What part felt strongest?",
  "What would you want to see next?",
  "Who should this person talk to?",
  "What was hard to follow?",
];

/** Questions for the pitch at `runningOrderIndex` (0 for the first pitch of the event). */
export function questionsForPitch(
  runningOrderIndex: number,
  count: number = QUESTIONS_PER_PITCH,
): string[] {
  const size = QUESTION_BANK.length;
  const start = (Math.max(0, Math.floor(runningOrderIndex)) * count) % size;
  const picked: string[] = [];
  for (let offset = 0; offset < Math.min(count, size); offset += 1) {
    const question = QUESTION_BANK[(start + offset) % size];
    if (question !== undefined) picked.push(question);
  }
  return picked;
}
