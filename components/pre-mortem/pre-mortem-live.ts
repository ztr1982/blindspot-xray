"use client";

import { useCallback, useRef } from "react";
import { AI_DEADLINES } from "@/lib/llm-deadlines";
import type {
  PreMortemErrorPayload,
} from "./pre-mortem-types";
import type { CheckupBranchChoice, CheckupFamily, CheckupQuestion, CheckupVoices } from "./checkup-schema";

const ENDPOINT = "/api/xray/pre-mortem";
/** 开场唯一一次定制三问等待上限（与服务端 AI_DEADLINES.checkupServer 协同），兼顾恢复与弱网兜底。 */
export const CHECKUP_TIMEOUT_MS = AI_DEADLINES.checkupClient;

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
  /** 开场定制请求，等待上限由 CHECKUP_TIMEOUT_MS 统一维护，并校验 sessionId。 */
  runQuestions: (request: QuestionsRequest) => Promise<QuestionsResult>;
  cancel: () => void;
}

/** 开场问答客户端；题型分流、输入适配与逐站推演分别由独立模块负责。 */
export function usePreMortemLive(): UsePreMortemLive {
  const questionsControllersRef = useRef<Set<AbortController>>(new Set<AbortController>());
  const questionTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set<ReturnType<typeof setTimeout>>());

  const cancel = useCallback(() => {
    for (const controller of questionsControllersRef.current) controller.abort();
    questionsControllersRef.current.clear();
    for (const timer of questionTimersRef.current) clearTimeout(timer);
    questionTimersRef.current.clear();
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

  return { runQuestions, cancel };
}
