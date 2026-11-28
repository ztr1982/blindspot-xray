"use client";

import { useCallback, useRef } from "react";
import type {
  PreMortemAskResult,
  PreMortemErrorPayload,
  PreMortemLivePlan,
  PreMortemScenarioId,
} from "./pre-mortem-types";

const ENDPOINT = "/api/xray/pre-mortem";
const CACHE_PREFIX = "premortem_live_v1:";
const CACHE_TTL_MS = 30 * 60 * 1000;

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

export interface UsePreMortemLive {
  runPlan: (request: PlanRequest) => Promise<PreMortemLivePlan>;
  ask: (request: AskRequest) => Promise<PreMortemAskResult>;
  cancel: () => void;
}

/**
 * 实时链路客户端：分类在本地完成（不调模型），这里只负责 plan / ask。
 * 同一决定 30 分钟内命中 sessionStorage 缓存，现场反复演示不重复付费。
 */
export function usePreMortemLive(): UsePreMortemLive {
  const controllerRef = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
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
      if (data && Array.isArray(data.milestones) && data.milestones.length > 0) {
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

  return { runPlan, ask, cancel };
}
