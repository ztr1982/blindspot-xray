import { NextRequest, NextResponse } from "next/server";
import {
  DIMENSIONS_8,
  DimensionId,
  CustomCardJudgment,
  QuestionType,
} from "@/components/prism-constants";
import {
  buildLocalSituationFallback,
  SituationCardInput,
} from "@/components/situation-fallback";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };
const VALID_DIM_IDS = new Set<DimensionId>(DIMENSIONS_8.map((d) => d.id));
const VALID_RELATIONS = new Set(["matched", "neutral", "conflicted"]);

interface ParsedModelOutput {
  summary: string;
  judgments: CustomCardJudgment[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function sanitizeNoForbiddenWords(text: string): string {
  return text.replace(/原文/g, "原回答").replace(/全文/g, "摘要");
}

function extractAndParseJson(raw: string): unknown {
  const cleaned = raw.replace(/```(?:json)?/gi, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) {
    throw new Error("Missing JSON object");
  }
  const slice = cleaned.slice(start, end + 1);
  try {
    return JSON.parse(slice);
  } catch {
    const fixed = slice.replace(
      /"(?:\\.|[^"\\])*"|,(\s*[}\]])/g,
      (match, closing: string | undefined) => closing ?? match
    );
    return JSON.parse(fixed);
  }
}

function validateModelOutput(
  parsed: unknown,
  cards: SituationCardInput[]
): ParsedModelOutput {
  if (!isRecord(parsed)) throw new Error("Expected JSON object");
  if (typeof parsed.summary !== "string") throw new Error("Missing summary");
  const summary = sanitizeNoForbiddenWords(parsed.summary.trim());
  if (!summary || summary.length > 80) {
    throw new Error("Invalid summary length");
  }

  if (!Array.isArray(parsed.judgments)) {
    throw new Error("Missing judgments array");
  }

  const cardMap = new Map<string, SituationCardInput>(
    cards.map((c) => [c.id, c])
  );
  const byId = new Map<string, CustomCardJudgment>();

  for (const entry of parsed.judgments) {
    if (!isRecord(entry) || typeof entry.cardId !== "string") continue;
    if (!cardMap.has(entry.cardId)) continue;
    const rel =
      typeof entry.relation === "string" && VALID_RELATIONS.has(entry.relation)
        ? (entry.relation as CustomCardJudgment["relation"])
        : null;
    if (!rel) continue;
    const rawReason =
      typeof entry.reason === "string" && entry.reason.trim()
        ? sanitizeNoForbiddenWords(entry.reason.trim().slice(0, 120))
        : "基于回答摘要与你填写的处境比对";

    byId.set(entry.cardId, {
      cardId: entry.cardId,
      relation: rel,
      reason: rawReason,
    });
  }

  // 至少命中一半有效卡片判别才认为解析成功，其余未列出的卡片补为 neutral
  if (byId.size < Math.max(1, Math.ceil(cards.length / 2))) {
    throw new Error("Insufficient valid card judgments");
  }

  const normalized: CustomCardJudgment[] = cards.map((card) => {
    return (
      byId.get(card.id) ?? {
        cardId: card.id,
        relation: "neutral",
        reason: "本条回答摘要未明确涉及该维度前提，可作补充参考",
      }
    );
  });

  return { summary, judgments: normalized };
}

async function requestLlmSituation(params: {
  questionTitle: string;
  questionType: QuestionType;
  dimensionId: DimensionId;
  dimensionName: string;
  userText: string;
  cards: SituationCardInput[];
  retry: boolean;
}): Promise<string> {
  const apiKey = process.env.LLM_API_KEY?.trim();
  const baseUrl = process.env.LLM_BASE_URL?.trim().replace(/\/+$/, "");
  const model = process.env.LLM_MODEL?.trim();
  if (!apiKey || !baseUrl || !model) {
    throw new Error("LLM_NOT_CONFIGURED");
  }

  const isInquiry = params.questionType === "inquiry";
  const systemPrompt = isInquiry
    ? "你是「观点棱镜」阅读意图匹配助手。用户会输入自己在该公共/专题讨论中最想了解的内容或关注焦点，请完成两件事并返回纯 JSON（不要输出解释或 markdown）：\n" +
      '格式：{"summary":"15到45字的第一人称精炼阅读意图总结","judgments":[{"cardId":"卡片id","relation":"matched或neutral或conflicted","reason":"1句基于摘要的中文原因"}]}\n' +
      "规则：\n" +
      "1. summary 必须忠实用户提问或关切原意（如“想重点了解…”），禁止编造；\n" +
      "2. 对每张卡片判断关系：matched（摘要重点回应或契合用户想了解的问题）、neutral（未提及或仅轻描淡写）、conflicted（回答明显在讲完全另一侧焦点，与用户关切方向相反）；\n" +
      "3. reason 用 1 句自然中文解释基于该条摘要的判断理由，严禁出现“原文”“全文”字样。"
    : "你是「观点棱镜」处境分析助手。用户会输入自己在某一现实维度下的真实处境，请完成两件事并返回纯 JSON（不要输出解释或 markdown）：\n" +
      '格式：{"summary":"15到45字的第一人称精炼处境总结","judgments":[{"cardId":"卡片id","relation":"matched或neutral或conflicted","reason":"1句基于摘要的中文原因"}]}\n' +
      "规则：\n" +
      "1. summary 必须忠实用户原意，第一人称客观陈述（15~45字），禁止编造用户没说过的事实；\n" +
      "2. 对传入的每张卡片（claim + summary + tags），判断其建议前提与用户处境的关系：matched（明显契合）、neutral（未涉及或边界参考）、conflicted（前提明显冲突）；\n" +
      "3. reason 用 1 句自然中文解释基于该条摘要的判断理由，严禁出现“原文”“全文”字样。";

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
      temperature: 0.1,
      messages: [
        {
          role: "system",
          content: systemPrompt,
        },
        {
          role: "user",
          content:
            (params.retry
              ? "上次输出未能解析为有效 JSON，请严格只输出合法 JSON 对象。\n"
              : "") +
            JSON.stringify({
              questionTitle: params.questionTitle,
              questionType: params.questionType,
              dimensionId: params.dimensionId,
              dimensionName: params.dimensionName,
              userSituation: params.userText,
              cards: params.cards,
            }),
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error("LLM_HTTP_" + response.status);
  }
  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  return typeof content === "string" ? content.slice(0, 32000) : "";
}

export async function POST(request: NextRequest) {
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
    const raw = await request.text();
    if (raw.length > 48000) {
      return NextResponse.json(
        { error: "PAYLOAD_TOO_LARGE", message: "请求内容过长。" },
        { status: 413, headers: noStore }
      );
    }
    const parsed = JSON.parse(raw);
    if (!isRecord(parsed)) throw new Error("Not object");
    body = parsed;
  } catch {
    return NextResponse.json(
      { error: "INVALID_JSON", message: "请求 JSON 格式无效。" },
      { status: 400, headers: noStore }
    );
  }

  const dimensionId =
    typeof body.dimensionId === "string" &&
    VALID_DIM_IDS.has(body.dimensionId as DimensionId)
      ? (body.dimensionId as DimensionId)
      : null;
  const userText =
    typeof body.userText === "string" ? body.userText.trim().slice(0, 400) : "";

  if (!dimensionId || !userText) {
    return NextResponse.json(
      { error: "INVALID_INPUT", message: "请填写有效的维度和处境描述。" },
      { status: 400, headers: noStore }
    );
  }

  const dimMeta = DIMENSIONS_8.find((d) => d.id === dimensionId);
  const dimensionName =
    typeof body.dimensionName === "string" && body.dimensionName.trim()
      ? body.dimensionName.trim().slice(0, 20)
      : dimMeta?.name ?? dimensionId;
  const questionTitle =
    typeof body.questionTitle === "string"
      ? body.questionTitle.trim().slice(0, 120)
      : "";
  const questionType: QuestionType =
    body.questionType === "inquiry" ? "inquiry" : "decision";

  const rawCards = Array.isArray(body.cards) ? body.cards.slice(0, 20) : [];
  const cards: SituationCardInput[] = rawCards
    .filter(
      (c): c is Record<string, unknown> =>
        isRecord(c) && typeof c.id === "string" && c.id.trim().length > 0
    )
    .map((c) => ({
      id: (c.id as string).trim(),
      claim: typeof c.claim === "string" ? c.claim.slice(0, 240) : "",
      summary: typeof c.summary === "string" ? c.summary.slice(0, 600) : "",
      tags: Array.isArray(c.tags)
        ? c.tags
            .filter(
              (t): t is Record<string, unknown> =>
                isRecord(t) &&
                typeof t.dimension === "string" &&
                VALID_DIM_IDS.has(t.dimension as DimensionId)
            )
            .map((t) => ({
              dimension: t.dimension as DimensionId,
              value: typeof t.value === "string" ? t.value : "",
              label: typeof t.label === "string" ? t.label : "",
              reason: typeof t.reason === "string" ? t.reason : "",
            }))
        : [],
    }));

  if (cards.length === 0) {
    const emptyFallback = buildLocalSituationFallback({
      dimensionId,
      dimensionName,
      userText,
      questionType,
      cards: [],
    });
    return NextResponse.json(emptyFallback, { status: 200, headers: noStore });
  }

  const hasLlmEnv =
    Boolean(process.env.LLM_API_KEY?.trim()) &&
    Boolean(process.env.LLM_BASE_URL?.trim()) &&
    Boolean(process.env.LLM_MODEL?.trim());

  if (!hasLlmEnv) {
    return NextResponse.json(
      buildLocalSituationFallback({
        dimensionId,
        dimensionName,
        userText,
        questionType,
        cards,
      }),
      { status: 200, headers: noStore }
    );
  }

  try {
    const firstRaw = await requestLlmSituation({
      questionTitle,
      questionType,
      dimensionId,
      dimensionName,
      userText,
      cards,
      retry: false,
    });
    try {
      const validated = validateModelOutput(
        extractAndParseJson(firstRaw),
        cards
      );
      return NextResponse.json(
        {
          mode: "llm",
          dimensionId,
          summary: validated.summary,
          judgments: validated.judgments,
        },
        { status: 200, headers: noStore }
      );
    } catch {
      // 解析/格式校验失败时最多重试 1 次
      const retryRaw = await requestLlmSituation({
        questionTitle,
        questionType,
        dimensionId,
        dimensionName,
        userText,
        cards,
        retry: true,
      });
      const validated = validateModelOutput(
        extractAndParseJson(retryRaw),
        cards
      );
      return NextResponse.json(
        {
          mode: "llm",
          dimensionId,
          summary: validated.summary,
          judgments: validated.judgments,
        },
        { status: 200, headers: noStore }
      );
    }
  } catch {
    // 超时 / 网络错误 / 重试仍失败 → 无感降级为本地整理
    return NextResponse.json(
      buildLocalSituationFallback({
        dimensionId,
        dimensionName,
        userText,
        questionType,
        cards,
      }),
      { status: 200, headers: noStore }
    );
  }
}
