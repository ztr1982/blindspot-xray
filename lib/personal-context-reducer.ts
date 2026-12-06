import type { PersonalContextInput, PersonalContextRecord, PersonalDimension, PersonalFact, PersonalStatus, PersonalStatement } from "./personal-context-schema";

export const PERSONAL_CONTEXT_TTL_SECONDS = 86400;
const hypothetical = /假如|假设|如果|要是|试算|what if|suppos(?:e|ing)|hypothetical/i;
const uncertain = /不确定|不知道|说不准|不清楚|也许|可能|not sure|uncertain|maybe/i;
const otherPerson = /我朋友|我的朋友|我同事|我的同事|my friend|my colleague/i;
export function personalStatus(text: string, intent: string | undefined): PersonalStatus {
  if (intent === "hypothesis" || hypothetical.test(text)) return "hypothesis";
  if (intent !== "actual" || uncertain.test(text) || otherPerson.test(text)) return "unknown";
  return "self_reported";
}
function dimension(label: string): PersonalDimension {
  if (/家庭|父母|家人|family|parent/i.test(label)) return "family";
  if (/预算|存款|现金|贷款|开销|cash|budget|saving|debt/i.test(label)) return "budget";
  if (/时间|工时|作息|time|hour/i.test(label)) return "time";
  if (/学历|专业|学位|degree|education/i.test(label)) return "education";
  if (/城市|地区|地域|city|location/i.test(label)) return "location";
  if (/风险|压力|risk|pressure/i.test(label)) return "risk";
  if (/offer|岗位|行业|资源|job|industry/i.test(label)) return "resource";
  return "info";
}
/** These narrow literal rules never convert offer quality, property or polarity into cash. */
function literalFacts(statement: PersonalStatement, status: PersonalStatus): PersonalFact[] {
  if (status !== "self_reported") return [];
  const text = statement.text;
  const negatesBuffer = /不够|不充[足裕]|撑不到|不足|不到|少于|低于/.test(text);
  const found: Array<[string, string, PersonalDimension]> = [];
  if (/(?:家里|父母|家庭|预算).{0,10}(?:不支持|不能|无法|不会|不愿|不兜底).{0,8}(?:承担|支付|兜底|支持|长期|全职)?/.test(text)) found.push(["family.living_support", "no", "family"]);
  else if (/(?:家里|父母|家庭).{0,8}(?:可以|能够|会|能).{0,6}(?:稳定)?(?:承担|支付|兜底).{0,10}(?:生活费|生活开销)/.test(text)) found.push(["family.living_support", "yes", "family"]);
  if (/(?:已|已经)拿到.{0,6}(?:保底工作|保底offer)/i.test(text)) found.push(["career.backup_offer_in_hand", "yes", "resource"]);
  if (/(?:需要|得靠|必须靠).{0,4}(?:兼职|借款).{0,8}(?:开销|生活费)/.test(text)) found.push(["budget.living_source", "parttime_or_loans", "budget"]);
  if (!negatesBuffer && /(?:手头|积蓄|存款).{0,8}(?:勉强|大概).{0,5}(?:够|撑).{0,5}(?:一年|12个月)/.test(text)) found.push(["budget.runway", "tight_year", "budget"]);
  if (!negatesBuffer && /(?:手头|积蓄|存款).{0,8}(?:够|撑).{0,5}(?:半年|六个月|6个月)/.test(text)) found.push(["budget.runway", "six_months", "budget"]);
  if (/(?:基本月光|手头暂无多余缓冲|paycheck to paycheck)/i.test(text)) found.push(["budget.runway", "none", "budget"]);
  if (!negatesBuffer && /(?:流动资金|手头积蓄).{0,4}(?:充足|充裕)/.test(text)) found.push(["budget.runway", "ample", "budget"]);
  if (/(?:^|[，,；;：:])\s*(?:我|自己)(?:现在|目前|已经|仍然|还|也)*.{0,2}(?:没有|无|不背).{0,3}(?:贷款|房贷)/.test(text)) found.push(["budget.debt", "no", "budget"]);
  else if (/(?:^|[，,；;：:])\s*(?:我|自己)(?:现在|目前|已经|仍然|还|也)*.{0,2}(?:有|背着|承担|还着).{0,5}(?:贷款|房贷)/.test(text)) found.push(["budget.debt", "yes", "budget"]);
  return found.map(([predicate, value, dimensionId]) => ({ id: `${statement.id}:${predicate}`, sliderId: statement.sliderId,
    dimensionId, predicate, value, evidence: text, origin: "user_statement", status }));
}
export function reducePersonalContext(previous: PersonalContextRecord | null, input: PersonalContextInput, now = Date.now()): PersonalContextRecord {
  const clear = new Set(input.clearSlots);
  const statements = new Map<string, PersonalStatement>();
  for (const item of previous?.statements ?? []) if (!clear.has(item.sliderId)) statements.set(item.id, item);
  for (const item of input.statements) statements.set(item.id, item);
  const kept = [...statements.values()].slice(-32);
  const facts: PersonalFact[] = [];
  const previousActual = new Map((previous?.facts ?? []).filter(f => f.id.startsWith("filter:") && f.status === "selected").map(f => [f.sliderId, f]));
  for (const item of input.items) {
    const status = personalStatus(item.customText || item.valueLabel, item.intent);
    if (status === "hypothesis" && previousActual.has(item.sliderId)) facts.push(previousActual.get(item.sliderId)!);
    facts.push({ id: `${status === "hypothesis" ? "trial" : "filter"}:${item.sliderId}`, sliderId: item.sliderId,
      dimensionId: dimension(item.label), predicate: `filter.${item.sliderId}`, value: item.valueLabel, evidence: item.customText || item.valueLabel,
      origin: status === "hypothesis" ? "trial" : item.customText ? "model_inference" : "user_selection",
      status: status === "self_reported" ? (item.customText ? "inferred" : "selected") : status });
    if (item.customText && !kept.some(s => s.sliderId === item.sliderId && s.text === item.customText)) {
      const statement = { id: `custom:${item.sliderId}`, sliderId: item.sliderId, text: item.customText, intent: item.intent };
      facts.push({ id: statement.id, sliderId: item.sliderId, dimensionId: dimension(item.label), predicate: "statement", value: item.customText,
        evidence: item.customText, origin: "user_statement", status });
      facts.push(...literalFacts(statement, status));
    }
  }
  for (const statement of kept) {
    const status = personalStatus(statement.text, statement.intent);
    facts.push({ id: `statement:${statement.id}`, sliderId: statement.sliderId, dimensionId: "info", predicate: "statement",
      value: statement.text, evidence: statement.text, origin: status === "hypothesis" ? "trial" : "user_statement", status });
    facts.push(...literalFacts(statement, status));
  }
  for (const statement of kept) {
    if (!/更正|纠正|改为|现在(?:已经)?|correction|actually|now /i.test(statement.text)) continue;
    const replacements = literalFacts(statement, personalStatus(statement.text, statement.intent));
    for (const replacement of replacements) {
      for (const fact of facts) {
        if (fact.predicate === replacement.predicate && fact.evidence !== statement.text && fact.status === "self_reported" &&
            kept.findIndex(s => s.text === fact.evidence) < kept.indexOf(statement)) {
          fact.status = "withdrawn";
          for (const raw of facts) if (raw.predicate === "statement" && raw.evidence === fact.evidence) raw.status = "unknown";
        }
      }
    }
  }
  const literal = facts.filter(f => f.status !== "withdrawn" && !f.predicate.startsWith("filter.") && f.predicate !== "statement");
  const conflicts = new Set(literal.filter(f => literal.some(other => other.predicate === f.predicate && other.value !== f.value)).map(f => f.predicate));
  for (const fact of facts) if (conflicts.has(fact.predicate) || (fact.predicate === "statement" && literal.some(f => conflicts.has(f.predicate) && f.evidence === fact.evidence))) fact.status = "conflicted";
  return { version: 1, scopeId: input.scopeId, decision: input.decision, sandboxId: input.sandboxId,
    revision: (previous?.revision ?? 0) + 1, createdAt: previous?.createdAt ?? now, expiresAt: now + PERSONAL_CONTEXT_TTL_SECONDS * 1000,
    items: input.items, statements: kept, facts, ...(input.originalQuestion ? { originalQuestion: input.originalQuestion } : previous?.originalQuestion ? { originalQuestion: previous.originalQuestion } : {}) };
}
