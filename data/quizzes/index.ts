import q1 from "./01-foundations-networking.json";
import q2 from "./01-foundations-scalability.json";
import q3 from "./02-scalability-load-balancing.json";
import q4 from "./03-databases-replication-sharding.json";
import q5 from "./04-caching-strategies.json";
import q6 from "./05-messaging-kafka-queues.json";
import q7 from "./06-microservices-patterns.json";
import q8 from "./07-real-world-rate-limiter.json";
import q9 from "./09-design-patterns-bloom-filters.json";
import q10 from "./12-interview-prep-framework.json";
import type { QuizQuestion } from "../../.vitepress/theme/composables/useQuiz";

export interface PredefinedQuiz {
  id: string;
  title: string;
  description: string;
  questions: QuizQuestion[];
}

export const ALL_QUIZZES: Record<string, PredefinedQuiz> = {
  [q1.id]: q1 as PredefinedQuiz,
  [q2.id]: q2 as PredefinedQuiz,
  [q3.id]: q3 as PredefinedQuiz,
  [q4.id]: q4 as PredefinedQuiz,
  [q5.id]: q5 as PredefinedQuiz,
  [q6.id]: q6 as PredefinedQuiz,
  [q7.id]: q7 as PredefinedQuiz,
  [q8.id]: q8 as PredefinedQuiz,
  [q9.id]: q9 as PredefinedQuiz,
  [q10.id]: q10 as PredefinedQuiz,
};

// Aliases for shorthand IDs (e.g. "foundations-networking" -> "01-foundations-networking")
export const QUIZ_ALIASES: Record<string, string> = {
  "foundations-networking": "01-foundations-networking",
  networking: "01-foundations-networking",
  "foundations-scalability": "01-foundations-scalability",
  scalability: "01-foundations-scalability",
  "load-balancing": "02-scalability-load-balancing",
  "consistent-hashing": "02-scalability-load-balancing",
  databases: "03-databases-replication-sharding",
  "replication-sharding": "03-databases-replication-sharding",
  caching: "04-caching-strategies",
  "caching-strategies": "04-caching-strategies",
  messaging: "05-messaging-kafka-queues",
  kafka: "05-messaging-kafka-queues",
  microservices: "06-microservices-patterns",
  "microservices-patterns": "06-microservices-patterns",
  "rate-limiter": "07-real-world-rate-limiter",
  "rate-limiting": "07-real-world-rate-limiter",
  "bloom-filters": "09-design-patterns-bloom-filters",
  "design-patterns": "09-design-patterns-bloom-filters",
  "interview-prep": "12-interview-prep-framework",
  "8-step-framework": "12-interview-prep-framework",
};

/**
 * Resolves a quiz by its primary ID or alias.
 */
export function getPredefinedQuiz(idOrAlias: string): PredefinedQuiz | null {
  if (!idOrAlias) return null;
  const canonicalId = QUIZ_ALIASES[idOrAlias] || idOrAlias;
  return ALL_QUIZZES[canonicalId] || null;
}
