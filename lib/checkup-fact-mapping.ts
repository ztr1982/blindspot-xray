import type { CheckupPack } from "@/components/pre-mortem/checkup-schema";
import type { PersonalContextSnapshot } from "./personal-context-schema";

/** Match specific supported facts to specific option IDs. Polarity never establishes a fact. */
export function mapPersonalAnswers(snapshot: PersonalContextSnapshot, pack: CheckupPack): Array<string | null> {
  const facts = snapshot.facts.filter(f => f.status === "self_reported" || f.status === "selected");
  const has = (predicate: string, value: string) => facts.some(f => f.predicate === predicate && f.value === value);
  const rules: Record<string, boolean> = {
    "k-q1-low": has("budget.living_source", "parttime_or_loans"),
    "k-q1-mid": has("budget.runway", "tight_year"),
    "k-q1-high-a": has("family.living_support", "yes"),
    "k-q1-high-b": has("career.backup_offer_in_hand", "yes"),
    "c-q1-low": has("budget.runway", "none"),
    "c-q1-mid": has("budget.runway", "six_months"),
    "c-q1-high": has("budget.runway", "ample"),
  };
  return pack.questions.map(question => {
    const options = question.options.filter(option => rules[option.id] === true || facts.some(f =>
      f.origin === "user_statement" && f.evidence.trim() === option.label.trim()));
    return options.length === 1 ? options[0].id : null;
  });
}
