"use client";

import { useCallback, useRef } from "react";
import { AI_DEADLINES } from "@/lib/llm-deadlines";
import type {
  PreMortemAskResult,
  PreMortemErrorPayload,
  PreMortemLivePlan,
  PreMortemScenarioId,
} from "./pre-mortem-types";
import type { CheckupBranchChoice, CheckupFamily, CheckupQuestion, CheckupVoices } from "./checkup-schema";

const ENDPOINT = "/api/xray/pre-mortem";
const CACHE_PREFIX = "premortem_live_v1:";
const CACHE_TTL_MS = 30 * 60 * 1000;
/** 开场唯一一次定制三问等待上限（与服务端 AI_DEADLINES.checkupServer 协同），兼顾恢复与弱网兜底。 */
export const CHECKUP_TIMEOUT_MS = AI_DEADLINES.checkupClient;

interface CacheEntry {
  savedAt: number;
  data: PreMortemLivePlan;
}

function cacheKey(decision: string, locale: string, selfCheckIds: string[]): string {
  return CACHE_PREFIX + locale + ":" + decision.trim().slice(0, 160) + ":" + selfCheckIds.join(",");
}

function readCache(key: string): PreMortemLivePlan | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const entry = JSON.parse(raw) as CacheEntry;
    if (!entry || typeof entry.savedAt !== "number") return null;
    if (Date.now() - entry.savedAt > CACHE_TTL_MS) {
      window.sessionStorage.removeItem(key);
      return null;
    }
    return entry.data;
  } catch {
    return null;
  }
}

function writeCache(key: string, data: PreMortemLivePlan): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data } satisfies CacheEntry));
  } catch {
    // ignore quota errors
  }
}

async function postJson<T>(body: unknown, signal: AbortSignal): Promise<T> {
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
    signal,
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const err = payload as PreMortemErrorPayload | null;
    throw new Error(
      err && typeof err.message === "string" && err.message
        ? err.message
        : "HTTP " + response.status,
    );
  }
  if (!payload || typeof payload !== "object") {
    throw new Error("INVALID_RESPONSE");
  }
  return payload as T;
}

export interface PlanRequest {
  decision: string;
  locale: "zh" | "en";
  selfCheckIds: string[];
}

export interface AskRequest {
  decision: string;
  locale: "zh" | "en";
  gapLabel: string;
  question: string;
  round: number;
  presetId: PreMortemScenarioId | null;
  evidence: Array<{ quote: string; authorName: string | null }>;
}

export interface QuestionsRequest {
  contextSnapshotId?: string;
  decision: string;
  locale: "zh" | "en";
  family: CheckupFamily;
  /** 在 SUBMIT、发起请求之前生成；迟到响应按它丢弃。 */
  sessionId: string;
  /** 可选：从「建议筛选」导入的个人条件摘要。 */
  xrayContext?: string;
}

export interface QuestionsResponse {
  kind: "questions";
  sessionId: string;
  locale: "zh" | "en";
  family: CheckupFamily;
  origin: "model" | "local";
  questions: CheckupQuestion[];
  voices?: CheckupVoices | null;
  closers: Record<string, string>;
  branchChoices?: readonly CheckupBranchChoice[];
  repaired: boolean;
  notes: string[];
}

export type QuestionsResult =
  | { ok: true; data: QuestionsResponse }
  | { ok: false; reason: "timeout" | "network" | "invalid" | "http"; message: string };

export interface UsePreMortemLive {
  runPlan: (request: PlanRequest) => Promise<PreMortemLivePlan>;
  ask: (request: AskRequest) => Promise<PreMortemAskResult>;
  /** 决策推演第一期：开场唯一一次调用，内置 6 秒超时与 sessionId 校验。 */
  runQuestions: (request: QuestionsRequest) => Promise<QuestionsResult>;
  cancel: () => void;
}

/**
 * 实时链路客户端：分类在本地完成（不调模型），这里只负责 plan / ask。
 * 同一决定 30 分钟内命中 sessionStorage 缓存，现场反复演示不重复付费。
 */
export function usePreMortemLive(): UsePreMortemLive {
  const controllerRef = useRef<AbortController | null>(null);
  const questionsControllersRef = useRef<Set<AbortController>>(new Set<AbortController>());
  const questionTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set<ReturnType<typeof setTimeout>>());

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    for (const controller of questionsControllersRef.current) controller.abort();
    questionsControllersRef.current.clear();
    for (const timer of questionTimersRef.current) clearTimeout(timer);
    questionTimersRef.current.clear();
  }, []);

  const runPlan = useCallback(async (request: PlanRequest): Promise<PreMortemLivePlan> => {
    const key = cacheKey(request.decision, request.locale, request.selfCheckIds);
    const cached = readCache(key);
    if (cached) return cached;

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      const data = await postJson<PreMortemLivePlan>(
        {
          mode: "plan",
          decision: request.decision,
          locale: request.locale,
          selfCheckIds: request.selfCheckIds,
        },
        controller.signal,
      );
      if (
        data &&
        !data.degraded &&
        data.sourceCount > 0 &&
        Array.isArray(data.milestones) &&
        data.milestones.length > 0
      ) {
        writeCache(key, data);
      }
      return data;
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
    }
  }, []);

  const ask = useCallback(async (request: AskRequest): Promise<PreMortemAskResult> => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      return await postJson<PreMortemAskResult>(
        {
          mode: "ask",
          decision: request.decision,
          locale: request.locale,
          gapLabel: request.gapLabel,
          question: request.question,
          round: request.round,
          presetId: request.presetId,
          evidence: request.evidence.slice(0, 3),
        },
        controller.signal,
      );
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
    }
  }, []);

  const runQuestions = useCallback(async (request: QuestionsRequest): Promise<QuestionsResult> => {
    // 每次新提交先取消同一链路上的在途请求，旧响应由 sessionId 再兜一层。
    for (const controller of questionsControllersRef.current) controller.abort();
    questionsControllersRef.current.clear();
    for (const timer of questionTimersRef.current) clearTimeout(timer);
    questionTimersRef.current.clear();

    const controller = new AbortController();
    questionsControllersRef.current.add(controller);
    let timedOut = false;
    let timeoutReject: ((error: Error) => void) | null = null;
    const timeoutGate = new Promise<never>((_resolve, reject) => {
      timeoutReject = reject;
    });
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
      timeoutReject?.(new Error("CHECKUP_TIMEOUT"));
    }, CHECKUP_TIMEOUT_MS);
    questionTimersRef.current.add(timer);

    try {
      const requestPromise = postJson<QuestionsResponse>(
        {
          mode: "questions",
          ...(request.contextSnapshotId ? { contextSnapshotId: request.contextSnapshotId } : {}),
          decision: request.decision,
          locale: request.locale,
          family: request.family,
          sessionId: request.sessionId,
          ...(request.xrayContext ? { xrayContext: request.xrayContext } : {}),
        },
        controller.signal,
      );
      // 超时即切本地题库：不依赖对端是否响应 abort。
      const data = await Promise.race([requestPromise, timeoutGate]);
      if (
        !data ||
        data.kind !== "questions" ||
        data.sessionId !== request.sessionId ||
        !Array.isArray(data.questions) ||
        data.questions.length < 2 ||
        data.questions.length > 4 ||
        !data.closers ||
        typeof data.closers !== "object"
      ) {
        return { ok: false, reason: "invalid", message: "INVALID_QUESTIONS_PAYLOAD" };
      }
      return { ok: true, data };
    } catch (error) {
      if (timedOut) return { ok: false, reason: "timeout", message: "CHECKUP_TIMEOUT" };
      const message = error instanceof Error ? error.message : "NETWORK_FAILED";
      return { ok: false, reason: message.startsWith("HTTP ") ? "http" : "network", message };
    } finally {
      clearTimeout(timer);
      questionTimersRef.current.delete(timer);
      questionsControllersRef.current.delete(controller);
    }
  }, []);

  return { runPlan, ask, runQuestions, cancel };
}
