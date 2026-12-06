/** Shared data contract only. No browser, network or server credentials here. */
export type PersonalIntent = "actual" | "hypothesis" | "unknown";
export type PersonalStatus = "self_reported" | "selected" | "inferred" | "hypothesis" | "unknown" | "conflicted" | "withdrawn";
export type PersonalDimension = "time" | "budget" | "education" | "location" | "family" | "risk" | "resource" | "info";
export interface PersonalConditionItem {
  sliderId: string;
  label: string;
  valueLabel: string;
  customText?: string;
  intent?: PersonalIntent;
}
export interface PersonalStatement {
  id: string;
  sliderId: string;
  text: string;
  intent?: PersonalIntent;
}
export interface PersonalContextInput {
  scopeId: string;
  decision: string;
  sandboxId: string;
  items: PersonalConditionItem[];
  statements: PersonalStatement[];
  clearSlots: string[];
  originalQuestion?: string;
}
export interface PersonalFact {
  id: string;
  sliderId: string;
  dimensionId: PersonalDimension;
  predicate: string;
  value: string;
  evidence: string;
  origin: "user_statement" | "user_selection" | "model_inference" | "trial";
  status: PersonalStatus;
}
export interface PersonalContextRecord {
  version: 1;
  scopeId: string;
  decision: string;
  sandboxId: string;
  revision: number;
  createdAt: number;
  expiresAt: number;
  items: PersonalConditionItem[];
  statements: PersonalStatement[];
  facts: PersonalFact[];
  originalQuestion?: string;
}
export interface PersonalContextSnapshot extends PersonalContextRecord { snapshotId: string }
export interface PersonalModelContext {
  submittedQuestion?: { text: string; status: "unverified_context" };
  version: 1;
  snapshotId: string;
  revision: number;
  facts: Array<{ field: string; value: string; statement: string; source: string }>;
  hypotheses: Array<{ field: string; value: string; statement: string }>;
  unresolved: Array<{ field: string; statement: string; reason: string }>;
  omittedCount: number;
}
export interface PersonalPreparation {
  snapshotId: string;
  revision: number;
  prefillOptionIds: Array<string | null>;
}
/** Compact non-secret selector; ownership is always enforced separately by the server. */
export function personalScopeKey(archiveId: string, schema: string): string {
  const text = archiveId + "\0" + schema;
  let a = 2166136261, b = 2246822507;
  for (let i = 0; i < text.length; i++) { a = Math.imul(a ^ text.charCodeAt(i), 16777619); b = Math.imul(b ^ text.charCodeAt(i), 3266489909); }
  return "pc1_" + (a >>> 0).toString(16) + "_" + (b >>> 0).toString(16) + "_" + text.length;
}
export class PersonalInputError extends Error {
  readonly code = "INVALID_PERSONAL_CONTEXT";
  readonly status = 400;
  constructor() { super("个人情境格式有误，请重新提交。 / Invalid personal context."); }
}
export function personalRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function bounded(value: unknown, max: number, required = true): string {
  if (typeof value !== "string" || value.length > max || (required && !value.trim())) throw new PersonalInputError();
  return value.trim();
}
function intent(value: unknown): PersonalIntent {
  return value === "actual" || value === "hypothesis" ? value : "unknown";
}
export function parsePersonalInput(raw: unknown): PersonalContextInput {
  if (!personalRecord(raw) || !Array.isArray(raw.items) || raw.items.length > 16 ||
      (raw.statements !== undefined && (!Array.isArray(raw.statements) || raw.statements.length > 32))) throw new PersonalInputError();
  const ids = new Set<string>();
  const items = raw.items.map(value => {
    if (!personalRecord(value)) throw new PersonalInputError();
    const sliderId = bounded(value.sliderId, 100);
    if (ids.has(sliderId)) throw new PersonalInputError();
    ids.add(sliderId);
    return { sliderId, label: bounded(value.label, 80), valueLabel: bounded(value.valueLabel, 240),
      ...(value.customText === undefined ? {} : { customText: bounded(value.customText, 1000, false) }), intent: intent(value.intent) };
  });
  const statements = ((raw.statements ?? []) as unknown[]).map(value => {
    if (!personalRecord(value)) throw new PersonalInputError();
    return { id: bounded(value.id, 100), sliderId: bounded(value.sliderId, 100), text: bounded(value.text, 1000), intent: intent(value.intent) };
  });
  const clearSlots = raw.clearSlots === undefined ? [] : raw.clearSlots;
  if (!Array.isArray(clearSlots) || clearSlots.length > 16) throw new PersonalInputError();
  return { scopeId: bounded(raw.scopeId, 300), decision: bounded(raw.decision, 240), sandboxId: bounded(raw.sandboxId, 160), items, statements,
    clearSlots: clearSlots.map(id => bounded(id, 100)),
    ...(raw.originalQuestion === undefined ? {} : { originalQuestion: bounded(raw.originalQuestion, 1000, false) }) };
}
