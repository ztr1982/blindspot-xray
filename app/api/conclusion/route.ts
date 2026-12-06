import { guardJsonPost, policyErrorResponse, readRequestText } from "@/lib/api-guard";
import { consumeAnalysisBudget, consumeModelBudget, ServerPolicyError } from "@/lib/xray-server-policy";
import { NextRequest, NextResponse } from "next/server";
import { readBoundedText } from "@/lib/http-body";
import type { QuestionType } from "@/components/prism-constants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

interface ConditionPayload {
  dimName: string;
  label: string;
}

interface MatchedPayload {
  claim: string;
  matchedPoints: string[];
  summary: string;
}

interface ConflictDetailPayload {
  dimName: string;
  userLabel: string;
  cardLabel: string;
  reason: string;
}

interface ConflictedPayload {
  claim: string;
  conflicts: ConflictDetailPayload[];
}

interface ConclusionPayload {
  questionTitle: string;
  questionType: QuestionType;
  selectedConditions: ConditionPayload[];
  matched: MatchedPayload[];
  conflicted: ConflictedPayload[];
  blindSpots: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function sanitizeNoForbiddenWords(text: string): string {
  return text
    .replace(/原文/g, "原回答")
    .replace(/全文/g, "摘要")
    .replace(/\s+/g, " ")
    .trim();
}

function buildLocalConclusionFallback(payload: ConclusionPayload): {
  mode: "fallback";
  conclusion: string;
} {
  const { questionType, selectedConditions, matched, conflicted, blindSpots } = payload;
  const isInquiry = questionType === "inquiry";

  const condPreview = selectedConditions
    .slice(0, 2)
    .map((c) => `${c.dimName}「${c.label}」`)
    .join("与");

  const matchSentence =
    matched.length > 0
      ? isInquiry
        ? `当前有 ${matched.length} 条回答直接命中你的焦点，尤其是“${matched[0].claim}”，可作为核心参考；`
        : `现有 ${matched.length} 条高参考回答与你的处境直接契合，例如“${matched[0].claim}”，建议优先精读；`
      : isInquiry
        ? "当前摘要暂未正面聚焦在你所选的细项上，建议结合补充回答交叉比对；"
        : "当前公开摘要中暂无完全贴合你处境组合的现成答案，切勿勉强套用主流建议；";

  const firstConflict = conflicted[0]?.conflicts[0];
  const conflictSentence =
    conflicted.length > 0 && firstConflict
      ? isInquiry
        ? `另需留意有 ${conflicted.length} 条回答重心在「${firstConflict.cardLabel}」，视角并不一致；`
        : `同时务必避开基于「${firstConflict.cardLabel}」前提的观点（这与你的${firstConflict.dimName}条件相反），避免盲目照抄；`
      : "";

  const blindSentence =
    blindSpots.length > 0
      ? `拍板前还建议补齐「${blindSpots.slice(0, 3).join("、")}」这些摘要未展开维度的现实核查，`
      : "其余未表态维度仍需结合自身实际权重核对，";

  const rawText = `${isInquiry ? "围绕你关注的" : "结合你当前的"}${condPreview}，${matchSentence}${conflictSentence}${blindSentence}最终取舍由你自己判断。`;
  return {
    mode: "fallback",
    conclusion: sanitizeNoForbiddenWords(rawText),
  };
}

function extractConclusionText(raw: string): string {
  const cleaned = raw.replace(/```(?:json)?/gi, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");

  if (start >= 0 && end > start) {
    const slice = cleaned.slice(start, end + 1);
    try {
      const parsed = JSON.parse(slice) as { conclusion?: unknown };
      if (typeof parsed?.conclusion === "string" && parsed.conclusion.trim()) {
        return sanitizeNoForbiddenWords(parsed.conclusion);
      }
    } catch {
      const fixed = slice.replace(
        /"(?:\\.|[^"\\])*"|,(\s*[}\]])/g,
        (match, closing: string | undefined) => closing ?? match
      );
      const parsed = JSON.parse(fixed) as { conclusion?: unknown };
      if (typeof parsed?.conclusion === "string" && parsed.conclusion.trim()) {
        return sanitizeNoForbiddenWords(parsed.conclusion);
      }
    }
  }

  throw new Error("Missing conclusion JSON field");
}

async function requestLlmConclusion(
  payload: ConclusionPayload,
  retry: boolean
): Promise<string> {
  const apiKey = process.env.LLM_API_KEY?.trim();
  const baseUrl = process.env.LLM_BASE_URL?.trim().replace(/\/+$/, "");
  const model = process.env.LLM_MODEL?.trim();
  if (!apiKey || !baseUrl || !model) {
    throw new Error("LLM_NOT_CONFIGURED");
  }

  const isInquiry = payload.questionType === "inquiry";
  const systemPrompt = isInquiry
    ? "你是「观点棱镜」阅读综合助手。请仅根据用户勾选的阅读意图、命中的回答摘要、不同视角的回答和未提及盲区，写一段 80～140 字克制、客观、有温度的阅读综合小结，并返回纯 JSON（不要 markdown）：\n" +
      '{"conclusion":"80到140字纯中文段落"}\n' +
      "硬性要求：\n" +
      "1. 严格基于传入事实总结，严禁编造任何数据或结论；\n" +
      "2. 不做绝对是非裁决，结尾保留读者自主判断权；\n" +
      "3. 严禁出现“原文”“全文”字样（只能用“摘要”“原回答”）。"
    : "你是「观点棱镜」决策参考总结助手。请仅根据用户选择的现实处境、契合卡主张、冲突卡的前提差异和集体盲区，写一段 80～140 字克制、客观、有温度的第一或第二人称综合建议，并返回纯 JSON（不要 markdown）：\n" +
      '{"conclusion":"80到140字纯中文段落"}\n' +
      "硬性要求：\n" +
      "1. 严格基于传入的 matched/conflicted/blindSpots 摘要事实，禁止脱离材料瞎编数字或建议；\n" +
      "2. 点明可优先借鉴的方向、必须警惕别照抄的相反前提、以及拍板前需补齐的盲区核查；\n" +
      "3. 不做“谁对谁错”的绝对裁决，不替用户拍板，严禁出现“原文”“全文”字样。";

  await consumeModelBudget();
  const response = await fetch(baseUrl + "/chat/completions", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + apiKey,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(12000),
    redirect: "error",
    body: JSON.stringify({
      model,
      temperature: 0.2,
      max_tokens: 1024,
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content:
            (retry ? "上次返回不符合 JSON 或字数不在合理范围，请返回 80～140 字的纯 JSON 对象。\n" : "") +
            JSON.stringify(payload),
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error("LLM_HTTP_" + response.status);
  }
  const data = JSON.parse(await readBoundedText(response.body, 128 * 1024, 12000));
  const content = data?.choices?.[0]?.message?.content;
  return typeof content === "string" ? content.slice(0, 12000) : "";
}

function validateConclusionLength(text: string): string {
  if (text.length < 40 || text.length > 220) {
    throw new Error("Conclusion length out of expected range");
  }
  return text;
}

export async function POST(request: NextRequest) {
  try { await guardJsonPost(request); }
  catch (error) { return policyErrorResponse(error); }
  const contentType = request.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();
  if (contentType !== "application/json") {
    return NextResponse.json(
      { error: "EXPECTED_JSON", message: "请求格式须为 JSON。" },
      { status: 415, headers: noStore }
    );
  }

  let body: Record<string, unknown>;
  try {
    const raw = await readRequestText(request);
    if (raw.length > 48000) {
      return NextResponse.json(
        { error: "PAYLOAD_TOO_LARGE", message: "请求内容过长。" },
        { status: 413, headers: noStore }
      );
    }
    const parsed = JSON.parse(raw);
    if (!isRecord(parsed)) throw new Error("Not object");
    body = parsed;
  } catch (error) {
    if (error instanceof ServerPolicyError) return policyErrorResponse(error);
    return NextResponse.json(
      { error: "INVALID_JSON", message: "请求 JSON 格式无效。" },
      { status: 400, headers: noStore }
    );
  }

  const questionTitle =
    typeof body.questionTitle === "string" ? body.questionTitle.trim().slice(0, 120) : "";
  const questionType: QuestionType =
    body.questionType === "inquiry" ? "inquiry" : "decision";

  const selectedConditions: ConditionPayload[] = Array.isArray(body.selectedConditions)
    ? body.selectedConditions
        .filter(
          (item): item is Record<string, unknown> =>
            isRecord(item) &&
            typeof item.dimName === "string" &&
            typeof item.label === "string" &&
            item.dimName.trim().length > 0 &&
            item.label.trim().length > 0
        )
        .slice(0, 10)
        .map((item) => ({
          dimName: (item.dimName as string).trim().slice(0, 24),
          label: sanitizeNoForbiddenWords((item.label as string).trim()).slice(0, 60),
        }))
    : [];

  if (!questionTitle || selectedConditions.length === 0) {
    return NextResponse.json(
      { error: "INVALID_INPUT", message: "请先选择至少 1 项处境后再生成结论。" },
      { status: 400, headers: noStore }
    );
  }

  const matched: MatchedPayload[] = Array.isArray(body.matched)
    ? body.matched
        .filter((item): item is Record<string, unknown> => isRecord(item) && typeof item.claim === "string")
        .slice(0, 6)
        .map((item) => ({
          claim: sanitizeNoForbiddenWords((item.claim as string).trim()).slice(0, 120),
          matchedPoints: Array.isArray(item.matchedPoints)
            ? item.matchedPoints
                .filter((p): p is string => typeof p === "string")
                .slice(0, 4)
                .map((p) => sanitizeNoForbiddenWords(p).slice(0, 60))
            : [],
          summary:
            typeof item.summary === "string"
              ? sanitizeNoForbiddenWords(item.summary).slice(0, 260)
              : "",
        }))
    : [];

  const conflicted: ConflictedPayload[] = Array.isArray(body.conflicted)
    ? body.conflicted
        .filter((item): item is Record<string, unknown> => isRecord(item) && typeof item.claim === "string")
        .slice(0, 6)
        .map((item) => ({
          claim: sanitizeNoForbiddenWords((item.claim as string).trim()).slice(0, 120),
          conflicts: Array.isArray(item.conflicts)
            ? item.conflicts
                .filter((c): c is Record<string, unknown> => isRecord(c))
                .slice(0, 4)
                .map((c) => ({
                  dimName: typeof c.dimName === "string" ? c.dimName.slice(0, 24) : "",
                  userLabel:
                    typeof c.userLabel === "string"
                      ? sanitizeNoForbiddenWords(c.userLabel).slice(0, 60)
                      : "",
                  cardLabel:
                    typeof c.cardLabel === "string"
                      ? sanitizeNoForbiddenWords(c.cardLabel).slice(0, 60)
                      : "",
                  reason:
                    typeof c.reason === "string"
                      ? sanitizeNoForbiddenWords(c.reason).slice(0, 120)
                      : "",
                }))
            : [],
        }))
    : [];

  const blindSpots: string[] = Array.isArray(body.blindSpots)
    ? body.blindSpots
        .filter((b): b is string => typeof b === "string" && b.trim().length > 0)
        .slice(0, 8)
        .map((b) => sanitizeNoForbiddenWords(b.trim()).slice(0, 24))
    : [];

  const payload: ConclusionPayload = {
    questionTitle,
    questionType,
    selectedConditions,
    matched,
    conflicted,
    blindSpots,
  };

  const hasLlmEnv =
    Boolean(process.env.LLM_API_KEY?.trim()) &&
    Boolean(process.env.LLM_BASE_URL?.trim()) &&
    Boolean(process.env.LLM_MODEL?.trim());

  if (!hasLlmEnv) {
    return NextResponse.json(buildLocalConclusionFallback(payload), {
      status: 200,
      headers: noStore,
    });
  }

  try { await consumeAnalysisBudget(); }
  catch (error) { return policyErrorResponse(error); }

  try {
    const firstRaw = await requestLlmConclusion(payload, false);
    try {
      const conclusion = validateConclusionLength(extractConclusionText(firstRaw));
      return NextResponse.json({ mode: "llm", conclusion }, { status: 200, headers: noStore });
    } catch {
      const retryRaw = await requestLlmConclusion(payload, true);
      const conclusion = validateConclusionLength(extractConclusionText(retryRaw));
      return NextResponse.json({ mode: "llm", conclusion }, { status: 200, headers: noStore });
    }
  } catch {
    return NextResponse.json(buildLocalConclusionFallback(payload), {
      status: 200,
      headers: noStore,
    });
  }
}
