/** AI-authored possibilities, never attributed to a source or asserted as user facts. */
export interface AIExploration {
  origin: "model" | "guided";
  summary: string;
  questions: string[];
  checks: string[];
}
