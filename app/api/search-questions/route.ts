import { guardJsonPost, policyErrorResponse, readRequestText } from "@/lib/api-guard";
import { ServerPolicyError, sharedCached } from "@/lib/xray-server-policy";
import { NextRequest, NextResponse } from "next/server";
import type { PrismResult } from "@/components/prism-constants";
import { findPrismFixture, PRISM_CASES } from "@/lib/prism-fixtures";
import { searchZhihuQuestions, ZhihuRateLimitError } from "@/lib/zhihu";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

export interface QuestionSearchCandidate {
  questionId: string;
  title: string;
  questionUrl: string;
  excerpt: string;
  voteupCount: number | null;
  isLocalFixture?: boolean;
}

const PRESET_KEYWORD_RULES: Array<{ questionId: string; keywords: string[] }> = [
  {
    questionId: "example_kaoyan",
    keywords: ["考研", "读研", "工作", "就业", "毕业", "二战", "找工作"],
  },
  {
    questionId: "example_career_switch",
    keywords: ["文科", "转行", "转码", "专业", "换行", "就业面"],
  },
  {
    questionId: "example_city_choice",
    keywords: ["老家", "家乡", "一线", "城市", "体制", "回老家", "留一线", "月薪"],
  },
];

function buildLocalCandidate(preset: PrismResult): QuestionSearchCandidate {
  const fixture = findPrismFixture(preset.questionId);
  const zhihuId = fixture?.zhihuQuestionId ?? preset.questionId;
  const firstCard = preset.cards[0];
  const rawPreview = firstCard
    ? `${firstCard.claim}：${firstCard.summary}`
    : `${preset.title}（已收录 ${preset.cards.length} 条精选回答摘要）`;
  const cleanPreview = rawPreview
    .replace(/原文/g, "原回答")
    .replace(/全文/g, "摘要")
    .replace(/\s+/g, " ")
    .trim();
  const excerpt =
    cleanPreview.length > 72 ? cleanPreview.slice(0, 70) + "…" : cleanPreview;

  let topVotes: number | null = null;
  for (const card of preset.cards) {
    if (
      typeof card.voteupCount === "number" &&
      (topVotes === null || card.voteupCount > topVotes)
    ) {
      topVotes = card.voteupCount;
    }
  }

  return {
    questionId: preset.questionId,
    title: preset.title,
    questionUrl: "https://www.zhihu.com/question/" + zhihuId,
    excerpt,
    voteupCount: topVotes,
    isLocalFixture: true,
  };
}

function matchLocalPresets(query: string): QuestionSearchCandidate[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [];

  const compactQuery = normalized.replace(/[\s，。！？、,.!?；;：“”"'()（）]/g, "");
  const scored: Array<{ preset: PrismResult; score: number }> = [];

  for (const preset of PRISM_CASES) {
    let score = 0;
    const rule = PRESET_KEYWORD_RULES.find((r) => r.questionId === preset.questionId);
    if (rule) {
      for (const kw of rule.keywords) {
        if (normalized.includes(kw)) score += 4;
      }
    }

    const titleLower = preset.title.toLowerCase();
    if (titleLower.includes(normalized)) {
      score += 8;
    } else if (compactQuery.length >= 2) {
      let charHits = 0;
      const seen = new Set<string>();
      for (let i = 0; i < compactQuery.length; i++) {
        const ch = compactQuery.charAt(i);
        if (seen.has(ch) || "我的是在了和与吗呢啊呀要不要什么".includes(ch)) continue;
        seen.add(ch);
        if (titleLower.includes(ch)) charHits += 1;
      }
      if (charHits >= 2) score += charHits;
    }

    if (score >= 3) {
      scored.push({ preset, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .map(({ preset }) => buildLocalCandidate(preset));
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

  let query = "";
  try {
    const raw = await readRequestText(request);
    if (raw.length <= 2000) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && typeof parsed.query === "string") {
        query = parsed.query.trim().slice(0, 120);
      }
    }
  } catch (error) {
    if (error instanceof ServerPolicyError) return policyErrorResponse(error);
    // 无效 JSON 走统一空输入校验提示
  }

  if (!query || query.length < 2) {
    return NextResponse.json(
      { error: "INVALID_QUERY", message: "请输入至少 2 个字的问题描述或关键词。" },
      { status: 400, headers: noStore }
    );
  }

  const localMatched = matchLocalPresets(query);

  try {
    const onlineRaw = await sharedCached("legacy-search-v1", query, () => searchZhihuQuestions(query));
    const localById = new Map<string, QuestionSearchCandidate>();
    for (const candidate of localMatched) {
      localById.set(candidate.questionId, candidate);
    }

    const merged: QuestionSearchCandidate[] = [...localMatched];
    const seenIds = new Set<string>(localMatched.map((c) => c.questionId));

    for (const item of onlineRaw) {
      const matchedFixture = findPrismFixture(item.questionId);
      if (matchedFixture) {
        const fixtureId = matchedFixture.result.questionId;
        if (!seenIds.has(fixtureId)) {
          seenIds.add(fixtureId);
          merged.unshift({
            ...buildLocalCandidate(matchedFixture.result),
            voteupCount: item.voteupCount ?? buildLocalCandidate(matchedFixture.result).voteupCount,
          });
        }
        continue;
      }

      if (!seenIds.has(item.questionId)) {
        seenIds.add(item.questionId);
        merged.push({
          questionId: item.questionId,
          title: item.title,
          questionUrl: item.questionUrl,
          excerpt: item.excerpt,
          voteupCount: item.voteupCount,
          isLocalFixture: localById.has(item.questionId) ? true : undefined,
        });
      }
    }

    const candidates = merged.slice(0, 5);
    if (candidates.length === 0) {
      return NextResponse.json(
        {
          mode: "empty",
          candidates: [],
          message: "暂未搜到直接匹配的知乎问答，可换几个关键词或直接粘贴知乎问题链接。",
        },
        { status: 200, headers: noStore }
      );
    }

    return NextResponse.json(
      {
        mode: "live",
        candidates,
      },
      { status: 200, headers: noStore }
    );
  } catch (error) {
    if (error instanceof ServerPolicyError) return policyErrorResponse(error);
    if (error instanceof ZhihuRateLimitError) {
      return NextResponse.json(
        {
          error: "ZHIHU_RATE_LIMIT",
          mode: "offline_fallback",
          message: "知乎搜索接口暂时限流，你可以先点选下方本地离线真题继续体验。",
          candidates: localMatched.length > 0 ? localMatched : PRISM_CASES.map(buildLocalCandidate),
        },
        { status: 429, headers: noStore }
      );
    }

    if (localMatched.length > 0) {
      return NextResponse.json(
        {
          mode: "offline_fallback",
          message: "实时搜索通道暂未连接，已为你匹配最相关的本地离线真题样本：",
          candidates: localMatched,
        },
        { status: 200, headers: noStore }
      );
    }

    return NextResponse.json(
      {
        error: "SEARCH_UNAVAILABLE",
        mode: "offline_fallback",
        message: "实时搜索通道暂未连接，你可以先体验下方 3 道完整知乎真题样本。",
        candidates: [],
      },
      { status: 503, headers: noStore }
    );
  }
}
