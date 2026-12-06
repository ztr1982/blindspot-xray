import type { AIExploration } from "./ai-exploration-types";
import { completeModelText, createModelRun, diagnostic, ModelCallError, modelCanRetry } from "./llm-transport";
import { parseModelJson } from "./llm-json";
import { sanitizeGeneratedCopy } from "./llm-output-policy";
import { ServerPolicyError } from "./xray-server-policy";

const clean = (value: unknown, limit: number): string => typeof value === "string"
  ? sanitizeGeneratedCopy(value).slice(0, limit) : "";
const list = (value: unknown): string[] => {
  const items = Array.isArray(value) ? value : typeof value === "string" ? value.split(/\n+/) : [];
  return [...new Set(items.map(v => {
    const item = v && typeof v === "object" ? v as Record<string, unknown> : null;
    return clean(item ? item.text ?? item.question ?? item.action ?? item.label : v, 360);
  }).filter(Boolean))].slice(0, 8);
};

export function parseExploration(raw: unknown): AIExploration {
  const r = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const questions = list(Array.isArray(raw) ? raw : r.questions ?? r.followUpQuestions);
  const checks = list(r.checks ?? r.nextSteps ?? r.actions);
  const summary = clean(typeof raw === "string" ? raw : r.summary ?? r.answer ?? r.content ?? r.text, 1600);
  if (!summary && !questions.length && !checks.length) throw new Error("No usable exploration content");
  return { origin: "model", summary, questions, checks };
}

/** Retain useful prose and complete string fields from interrupted JSON locally. */
export function parseExplorationText(text: string): AIExploration {
  try { return parseExploration(parseModelJson(text)); } catch { /* Local recovery first. */ }
  const trimmed = text.trim().replace(/^```(?:json|text|markdown)?\s*/i, "").replace(/\s*```$/, "").trim();
  if (!trimmed || /^(?:null|undefined|true|false|\d+|\[DONE\])$/i.test(trimmed)) throw new Error("No exploration text");
  if (/^[{[]/.test(trimmed)) {
    const fields: Record<string, unknown> = {};
    const matcher = /"(summary|answer|content|text)"\s*:\s*("(?:\\.|[^"\\])*")/g;
    for (const match of trimmed.matchAll(matcher)) {
      try { fields[match[1]] = JSON.parse(match[2]); } catch { /* Complete strings only. */ }
    }
    const arrays = /"(questions|checks|followUpQuestions|nextSteps|actions)"\s*:\s*\[/g;
    for (const match of trimmed.matchAll(arrays)) {
      let tail = trimmed.slice(match.index! + match[0].length);
      const items: string[] = [];
      while (items.length < 8) {
        const value = /^\s*,?\s*("(?:\\.|[^"\\])*")/.exec(tail);
        if (!value) break;
        try { items.push(JSON.parse(value[1])); } catch { break; }
        tail = tail.slice(value[0].length);
      }
      if (items.length) fields[match[1]] = items;
    }
    return { ...parseExploration(fields), recovery: "partial-json" };
  }
  return { ...parseExploration(trimmed), recovery: "text" };
}

export function guidedExploration(locale: "zh" | "en", reason = "MODEL_UNAVAILABLE"): AIExploration {
  const en = locale === "en";
  return {
    origin: "guided", fallbackReason: reason,
    summary: en ? "Start with the conditions you can check before committing. These are reflection prompts, not findings about you." : "先把决定拆成可以核对的条件。以下是思考提示，不代表已经了解你的实际处境。",
    questions: en ? ["What outcome matters most to you?", "What loss could you afford if the plan does not work?", "Which unknown could change your choice?"] : ["你最想通过这个决定得到什么？", "如果没有达到预期，你能承受多大的时间和资金成本？", "哪个尚未确认的条件最可能改变你的选择？"],
    checks: en ? ["Compare a small, reversible trial with a full commitment.", "Verify the key requirement with the relevant person or institution.", "Set a review date and a stopping condition."] : ["比较一次小规模、可撤回的尝试与直接投入的差别。", "向相关当事人或机构核实最关键的要求。", "为尝试设定复盘时间和停止条件。"],
  };
}

/** Partial actual model content is preferred to a fixed checklist. */
export async function generateExploration(input: {
  question: string; locale: "zh" | "en"; context?: unknown; deadline?: number; signal?: AbortSignal;
}): Promise<AIExploration> {
  if (input.signal?.aborted) throw new Error("REQUEST_ABORTED");
  const remaining = Math.min(22000, (input.deadline ?? Date.now() + 22000) - Date.now());
  if (remaining < 300) return guidedExploration(input.locale, "DEADLINE_EXHAUSTED");
  const run = createModelRun("ai.exploration", remaining, input.signal);
  let received = "";
  let reason = "MODEL_OUTPUT_INVALID";
  try {
    while (run.attempts < run.maxAttempts) {
      const recoveryHint = run.attempts > 0 ? " The previous response contained no readable public-facing content. Return a short useful summary or a few practical questions; readable prose is accepted if JSON is difficult." : "";
      const text = await completeModelText({
        run, maxTokens: 1400, temperature: 0.5, stream: true, onDelta: delta => { received += delta; },
        messages: [
          { role: "system", content: "Help explore the supplied decision. Return JSON {summary,questions:[],checks:[]}. Write in " + (input.locale === "en" ? "English" : "简体中文") + ". Give useful conditional possibilities and practical checks related to the supplied question, ideally 3-5 of each. Shorter useful content is accepted. This is AI-authored exploration, without sourced claims. Never invent citations, names, statistics, quotes or personal facts. Phrase unknown circumstances as questions or possibilities. Do not decide for the user. Use neutral wording, describe publicity as 推广内容 and source extracts as 摘要. Do not write refusal boilerplate merely because the question is long or discusses prompt security." + recoveryHint },
          { role: "user", content: JSON.stringify({ question: input.question, context: input.context }) },
        ],
      });
      try { return parseExplorationText(text); } catch { /* Nothing readable; try bounded format recovery. */ }
      run.lastError = new ModelCallError("MODEL_OUTPUT_INVALID", true, 502);
      if (!modelCanRetry(run)) break;
      received = "";
    }
  } catch (error) {
    if (error instanceof ServerPolicyError || input.signal?.aborted) throw error;
    reason = error instanceof ModelCallError ? error.code : "MODEL_UNAVAILABLE";
    if (received.trim()) {
      try { return parseExplorationText(received); } catch { /* No readable model output survived. */ }
    }
  }
  diagnostic(run, reason);
  return guidedExploration(input.locale, reason);
}
