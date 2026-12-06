import { guardJsonPost, policyErrorResponse, readRequestText } from "@/lib/api-guard";
import { consumeAnalysisBudget, consumeModelBudget, ServerPolicyError } from "@/lib/xray-server-policy";
import { NextRequest, NextResponse } from "next/server";
import { readBoundedText } from "@/lib/http-body";
import type { QuestionType } from "@/components/prism-constants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

interface CardTagPayload {
  dimName: string;
  label: string;
  reason: string;
}

interface TargetDimensionPayload {
  dimId: string;
  dimName: string;
  userCondition: string | null;
}

interface UserConditionPayload {
  dimName: string;
  label: string;
}

interface SupplementPayload {
  questionTitle: string;
  questionType: QuestionType;
  cardClaim: string;
  cardSummary: string;
  cardTags: CardTagPayload[];
  targetDimensions: TargetDimensionPayload[];
  allUserConditions: UserConditionPayload[];
}

interface SupplementItem {
  dimId: string;
  dimName: string;
  analysis: string;
}

const CAUTION_TEXT =
  "以上为 AI 基于公开回答摘要与你的处境所做的延伸推演，不代表原答主观点，不做是非裁决。";

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function sanitizeCopy(text: string): string {
  return text
    .replace(/原文/g, "原回答")
    .replace(/全文/g, "摘要")
    .replace(/\s+/g, " ")
    .trim();
}

function buildSingleDimFallback(
  payload: SupplementPayload,
  dim: TargetDimensionPayload
): SupplementItem {
  const isInquiry = payload.questionType === "inquiry";
  const claimPreview =
    payload.cardClaim.length > 36
      ? `${payload.cardClaim.slice(0, 35)}…`
      : payload.cardClaim;
  const coveredList = payload.cardTags
    .map((t) => t.dimName)
    .slice(0, 2)
    .join("、");
  const coveredHint = coveredList ? `（原摘要主要围绕${coveredList}展开）` : "";

  if (dim.userCondition) {
    const analysis = isInquiry
      ? `该回答摘要未直接展开「${dim.dimName}」${coveredHint}。结合你关注的「${dim.userCondition}」，建议对照其核心判断“${claimPreview}”，进一步核实该视角下的事实依据与适用边界。`
      : `该回答摘要未讨论「${dim.dimName}」${coveredHint}。考虑到你的处境是「${dim.userCondition}」，在参考“${claimPreview}”前，建议重点评估这一现实约束是否会改变该建议的可行性与成本。`;
    return {
      dimId: dim.dimId,
      dimName: dim.dimName,
      analysis: sanitizeCopy(analysis),
    };
  }

  const analysis = isInquiry
    ? `该回答摘要尚未覆盖「${dim.dimName}」维度${coveredHint}。若想更完整评估“${claimPreview}”，建议结合这一角度补充查阅其他公开讨论。`
    : `该回答摘要尚未提及「${dim.dimName}」前提${coveredHint}。直接套用“${claimPreview}”前，建议先确认自己在这方面的现实底线与可承受范围。`;

  return {
    dimId: dim.dimId,
    dimName: dim.dimName,
    analysis: sanitizeCopy(analysis),
  };
}

function buildLocalSupplementFallback(payload: SupplementPayload): {
  mode: "fallback";
  items: SupplementItem[];
  caution: string;
} {
  return {
    mode: "fallback",
    items: payload.targetDimensions.map((dim) =>
      buildSingleDimFallback(payload, dim)
    ),
    caution: CAUTION_TEXT,
  };
}

function parseJsonObject(raw: string): Record<string, unknown> {
  const cleaned = raw.replace(/```(?:json)?/gi, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) {
    throw new Error("Missing JSON object");
  }
  const slice = cleaned.slice(start, end + 1);
  try {
    const parsed = JSON.parse(slice);
    if (!isRecord(parsed)) throw new Error("Not an object");
    return parsed;
  } catch {
    const fixed = slice.replace(
      /"(?:\\.|[^"\\])*"|,(\s*[}\]])/g,
      (match, closing: string | undefined) => closing ?? match
    );
    const parsed = JSON.parse(fixed);
    if (!isRecord(parsed)) throw new Error("Not an object");
    return parsed;
  }
}

function validateSupplementItems(
  raw: string,
  payload: SupplementPayload
): SupplementItem[] {
  const parsed = parseJsonObject(raw);
  const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
  if (rawItems.length === 0) {
    throw new Error("Empty supplement items");
  }

  const byId = new Map<string, string>();
  const byName = new Map<string, string>();

  for (const entry of rawItems) {
    if (!isRecord(entry) || typeof entry.analysis !== "string") continue;
    const text = sanitizeCopy(entry.analysis);
    if (text.length < 16 || text.length > 180) continue;
    if (typeof entry.dimId === "string" && entry.dimId.trim()) {
      byId.set(entry.dimId.trim(), text);
    }
    if (typeof entry.dimName === "string" && entry.dimName.trim()) {
      byName.set(entry.dimName.trim(), text);
    }
  }

  let matchedCount = 0;
  const result: SupplementItem[] = payload.targetDimensions.map((dim) => {
    const hit = byId.get(dim.dimId) ?? byName.get(dim.dimName);
    if (hit) {
      matchedCount++;
      return { dimId: dim.dimId, dimName: dim.dimName, analysis: hit };
    }
    return buildSingleDimFallback(payload, dim);
  });

  if (matchedCount === 0) {
    throw new Error("No valid matched supplement item");
  }

  return result;
}

async function requestLlmSupplement(
  payload: SupplementPayload,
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
    ? "你是「观点棱镜」阅读延伸分析助手。某条知乎公开回答摘要没有覆盖用户关心的部分维度，请你在该回答摘要已有逻辑的基础上，针对每个 targetDimensions 写一段 40～85 字的简短客观补充分析，并返回纯 JSON（不要 markdown）：\n" +
      '{"items":[{"dimId":"原样返回dimId","dimName":"原样返回dimName","analysis":"40到85字纯中文补充分析"}]}\n' +
      "硬性规则：\n" +
      "1. 必须先承认该回答摘要未直接论述该维度，再顺着摘要观点结合用户的 userCondition 给出延伸思考角度或待核查问题；\n" +
      "2. 严禁伪造原答主说过的话，严禁做绝对是非裁决；\n" +
      "3. 严禁出现“原文”“全文”字样（只能称“摘要”“原回答”）。"
    : "你是「观点棱镜」处境盲区延伸分析助手。某条知乎公开回答摘要没有讨论用户关心的部分现实维度，请你在该回答摘要已有逻辑的基础上，结合用户填写的现实处境，针对每个 targetDimensions 写一段 40～85 字务实、克制、具体的补充分析，并返回纯 JSON（不要 markdown）：\n" +
      '{"items":[{"dimId":"原样返回dimId","dimName":"原样返回dimName","analysis":"40到85字纯中文补充分析"}]}\n' +
      "硬性规则：\n" +
      "1. 紧扣该条回答的主张逻辑与用户在该维度的 userCondition，点明这一未提及因素可能会如何加强、限制或需要补充权衡该建议；\n" +
      "2. 严禁把延伸分析伪装成原答主观点，不做“该选A还是B”的裁决，保留用户自主决策权；\n" +
      "3. 严禁出现“原文”“全文”字样（只能称“摘要”“原回答”）。";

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
      temperature: 0.25,
      max_tokens: 2048,
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content:
            (retry
              ? "上次输出未通过 JSON 或字数校验，请严格返回包含全部 targetDimensions 的纯 JSON 对象。\n"
              : "") + JSON.stringify(payload),
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error("LLM_HTTP_" + response.status);
  }
  const data = JSON.parse(await readBoundedText(response.body, 128 * 1024, 12000));
  const content = data?.choices?.[0]?.message?.content;
  return typeof content === "string" ? content.slice(0, 14000) : "";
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
    if (raw.length > 24000) {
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
    typeof body.questionTitle === "string"
      ? sanitizeCopy(body.questionTitle).slice(0, 120)
      : "";
  const questionType: QuestionType =
    body.questionType === "inquiry" ? "inquiry" : "decision";
  const cardClaim =
    typeof body.cardClaim === "string"
      ? sanitizeCopy(body.cardClaim).slice(0, 140)
      : "";
  const cardSummary =
    typeof body.cardSummary === "string"
      ? sanitizeCopy(body.cardSummary).slice(0, 600)
      : "";

  const cardTags: CardTagPayload[] = Array.isArray(body.cardTags)
    ? body.cardTags
        .filter((t): t is Record<string, unknown> => isRecord(t))
        .slice(0, 6)
        .map((t) => ({
          dimName: typeof t.dimName === "string" ? sanitizeCopy(t.dimName).slice(0, 20) : "",
          label: typeof t.label === "string" ? sanitizeCopy(t.label).slice(0, 48) : "",
          reason: typeof t.reason === "string" ? sanitizeCopy(t.reason).slice(0, 120) : "",
        }))
        .filter((t) => t.dimName.length > 0)
    : [];

  const targetDimensions: TargetDimensionPayload[] = Array.isArray(
    body.targetDimensions
  )
    ? body.targetDimensions
        .filter(
          (d): d is Record<string, unknown> =>
            isRecord(d) &&
            typeof d.dimId === "string" &&
            typeof d.dimName === "string" &&
            d.dimId.trim().length > 0 &&
            d.dimName.trim().length > 0
        )
        .slice(0, 4)
        .map((d) => ({
          dimId: (d.dimId as string).trim().slice(0, 24),
          dimName: sanitizeCopy(d.dimName as string).slice(0, 24),
          userCondition:
            typeof d.userCondition === "string" && d.userCondition.trim()
              ? sanitizeCopy(d.userCondition).slice(0, 60)
              : null,
        }))
    : [];

  const allUserConditions: UserConditionPayload[] = Array.isArray(
    body.allUserConditions
  )
    ? body.allUserConditions
        .filter(
          (c): c is Record<string, unknown> =>
            isRecord(c) &&
            typeof c.dimName === "string" &&
            typeof c.label === "string" &&
            c.dimName.trim().length > 0 &&
            c.label.trim().length > 0
        )
        .slice(0, 8)
        .map((c) => ({
          dimName: sanitizeCopy(c.dimName as string).slice(0, 24),
          label: sanitizeCopy(c.label as string).slice(0, 60),
        }))
    : [];

  if (!questionTitle || !cardSummary || targetDimensions.length === 0) {
    return NextResponse.json(
      { error: "INVALID_INPUT", message: "请至少选择 1 个未提及维度再进行补充分析。" },
      { status: 400, headers: noStore }
    );
  }

  const payload: SupplementPayload = {
    questionTitle,
    questionType,
    cardClaim: cardClaim || cardSummary.slice(0, 48),
    cardSummary,
    cardTags,
    targetDimensions,
    allUserConditions,
  };

  const hasLlmEnv =
    Boolean(process.env.LLM_API_KEY?.trim()) &&
    Boolean(process.env.LLM_BASE_URL?.trim()) &&
    Boolean(process.env.LLM_MODEL?.trim());

  if (!hasLlmEnv) {
    return NextResponse.json(buildLocalSupplementFallback(payload), {
      status: 200,
      headers: noStore,
    });
  }

  try { await consumeAnalysisBudget(); }
  catch (error) { return policyErrorResponse(error); }

  try {
    const firstRaw = await requestLlmSupplement(payload, false);
    try {
      const items = validateSupplementItems(firstRaw, payload);
      return NextResponse.json(
        { mode: "llm", items, caution: CAUTION_TEXT },
        { status: 200, headers: noStore }
      );
    } catch {
      const retryRaw = await requestLlmSupplement(payload, true);
      const items = validateSupplementItems(retryRaw, payload);
      return NextResponse.json(
        { mode: "llm", items, caution: CAUTION_TEXT },
        { status: 200, headers: noStore }
      );
    }
  } catch {
    return NextResponse.json(buildLocalSupplementFallback(payload), {
      status: 200,
      headers: noStore,
    });
  }
}
