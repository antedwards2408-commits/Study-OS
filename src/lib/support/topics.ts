/** What people write to us about. The ids are the ones the database allows (migration 0012). */
export const TOPICS = [
  { id: "question", label: "A question" },
  { id: "refund", label: "A refund" },
  { id: "group", label: "A group" },
  { id: "problem", label: "Something doesn't work" },
] as const;

export type TopicId = (typeof TOPICS)[number]["id"];
export const isTopic = (id: unknown): id is TopicId => TOPICS.some((topic) => topic.id === id);
