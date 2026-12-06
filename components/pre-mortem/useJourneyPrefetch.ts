"use client";

/**
 * 第二部分预取（§17.3）：独立请求、SSE 解析、身份比对、35s 截止、6s 续等、取消与锁包。
 * 不共用旧 plan / ask 的 controller 或缓存；预取自身绝不触发切页。
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  JourneySseDecoder,
  JOURNEY_CONSTANTS,
  type CheckupQ2Snapshot,
  type InsufficientReason,
  type JourneyBundle,
} from "./journey-schema";
import { decidePrefetchOutcome } from "./journey-engine";
import type { CheckupContinuePayload } from "./checkup-schema";

const ENDPOINT = "/api/xray/pre-mortem";

export type PrefetchStatus = "idle" | "pending" | "ready" | "insufficient" | "error";

export type ContinueDecision =
  | { kind: "locked"; bundle: JourneyBundle; degraded: boolean; firstPart: CheckupContinuePayload }
  | { kind: "wait" }
  | { kind: "insufficient"; reason: InsufficientReason; firstPart: CheckupContinuePayload };

export interface UseJourneyPrefetch {
  status: PrefetchStatus;
  fallbackBundle: JourneyBundle | null;
  readyBundle: JourneyBundle | null;
  lockedBundle: JourneyBundle | null;
  terminalReason: InsufficientReason | null;
  waiting: boolean;
  start: (snapshot: CheckupQ2Snapshot) => void;
  requestContinue: (firstPart: CheckupContinuePayload) => ContinueDecision;
  retry: () => void;
  cancel: () => void;
  reset: () => void;
}

function newRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return "jr-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}

function signatureOf(snapshot: CheckupQ2Snapshot): string {
  return [
    snapshot.sessionId, snapshot.decision, snapshot.family, snapshot.contentLocale,
    snapshot.q1.optionId, snapshot.q2.optionId, snapshot.chosenBranch || "", snapshot.contextSnapshotId || "",
    snapshot.xrayContext ? snapshot.xrayContext.slice(0, 60) : "",
  ].join("|");
}

function reasonFromCode(code: string): InsufficientReason {
  if (
    code === "QUOTA" ||
    code === "RATE_LIMIT" ||
    code === "IP_RATE_LIMIT" ||
    code === "DAILY_LIMIT" ||
    code === "MODEL_DAILY_LIMIT" ||
    code === "LLM_RATE_LIMIT" ||
    code === "BUSY" ||
    code === "HTTP_429"
  ) {
    return "quota";
  }
  if (
    code === "NETWORK" ||
    code === "MODEL_UNAVAILABLE" ||
    code === "HTTP_502" ||
    code === "HTTP_503" ||
    code === "HTTP_504"
  ) {
    return "network";
  }
  if (code === "DEADLINE" || code === "TIMEOUT") return "deadline";
  if (code === "SEARCH_EMPTY") return "search-empty";
  return "invalid-content";
}

export function useJourneyPrefetch(): UseJourneyPrefetch {
  const [status, setStatus] = useState<PrefetchStatus>("idle");
  const [fallbackBundle, setFallbackBundle] = useState<JourneyBundle | null>(null);
  const [readyBundle, setReadyBundle] = useState<JourneyBundle | null>(null);
  const [lockedBundle, setLockedBundle] = useState<JourneyBundle | null>(null);
  const [terminalReason, setTerminalReason] = useState<InsufficientReason | null>(null);
  const [waiting, setWaiting] = useState(false);

  const controllerRef = useRef<AbortController | null>(null);
  const wallTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const graceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapshotRef = useRef<CheckupQ2Snapshot | null>(null);
  const requestIdRef = useRef<string | null>(null);
  const signatureRef = useRef<string | null>(null);
  const continueRequestedRef = useRef(false);
  const firstPartRef = useRef<CheckupContinuePayload | null>(null);
  const lockedRef = useRef(false);
  const fallbackRef = useRef<JourneyBundle | null>(null);
  const readyRef = useRef<JourneyBundle | null>(null);
  const terminalRef = useRef<InsufficientReason | null>(null);
  const fallbackSeenRef = useRef(false);
  const aliveRef = useRef(true);

  const clearTimers = useCallback(() => {
    if (wallTimerRef.current !== null) { clearTimeout(wallTimerRef.current); wallTimerRef.current = null; }
    if (graceTimerRef.current !== null) { clearTimeout(graceTimerRef.current); graceTimerRef.current = null; }
  }, []);

  const abort = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
  }, []);

  const reset = useCallback(() => {
    abort();
    clearTimers();
    snapshotRef.current = null;
    requestIdRef.current = null;
    signatureRef.current = null;
    continueRequestedRef.current = false;
    firstPartRef.current = null;
    lockedRef.current = false;
    fallbackRef.current = null;
    readyRef.current = null;
    terminalRef.current = null;
    fallbackSeenRef.current = false;
    setStatus("idle");
    setFallbackBundle(null);
    setReadyBundle(null);
    setLockedBundle(null);
    setTerminalReason(null);
    setWaiting(false);
  }, [abort, clearTimers]);

  const cancel = reset;

  const settle = useCallback((reason: InsufficientReason | null, nextStatus: PrefetchStatus) => {
    terminalRef.current = reason;
    setTerminalReason(reason);
    setStatus(nextStatus);
    setWaiting(false);
    clearTimers();
    abort();
  }, [clearTimers, abort]);

  /** 只在 continueRequested 且未锁包时设置一次 lockedBundle。 */
  const tryLock = useCallback((graceExpired: boolean): ContinueDecision => {
    const firstPart = firstPartRef.current;
    if (!firstPart || !continueRequestedRef.current) return { kind: "wait" };
    const outcome = decidePrefetchOutcome({
      continueRequested: true,
      graceExpired,
      readyBundle: readyRef.current,
      fallbackBundle: fallbackRef.current,
      terminalReason: terminalRef.current,
      locked: lockedRef.current,
    });
    if (outcome.kind === "lock") {
      if (!lockedRef.current) {
        lockedRef.current = true;
        setLockedBundle(outcome.bundle);
        setWaiting(false);
        if (graceTimerRef.current !== null) { clearTimeout(graceTimerRef.current); graceTimerRef.current = null; }
        abort();
      }
      return { kind: "locked", bundle: outcome.bundle, degraded: outcome.degraded, firstPart };
    }
    if (outcome.kind === "insufficient") return { kind: "insufficient", reason: outcome.reason, firstPart };
    return { kind: "wait" };
  }, [abort]);

  const run = useCallback(async (
    snapshot: CheckupQ2Snapshot,
    requestId: string,
    signature: string,
    forceRetry = false,
  ) => {
    const controller = new AbortController();
    controllerRef.current = controller;
    const decoder = new JourneySseDecoder({
      sessionId: snapshot.sessionId,
      requestId,
      contentLocale: snapshot.contentLocale,
      origin: "live",
    });
    const isCurrent = () =>
      aliveRef.current && requestIdRef.current === requestId && signatureRef.current === signature;

    wallTimerRef.current = setTimeout(() => {
      if (!isCurrent()) return;
      // 35s 总时限：无论用户是否继续都要结束，不能后台无限运行。
      if (terminalRef.current === null) {
        if (readyRef.current) {
          if (continueRequestedRef.current && !lockedRef.current) tryLock(true);
          settle(null, "ready");
        } else if (fallbackRef.current) {
          readyRef.current = fallbackRef.current;
          setReadyBundle(fallbackRef.current);
          if (continueRequestedRef.current && !lockedRef.current) tryLock(true);
          settle(null, "ready");
        } else {
          settle("deadline", "insufficient");
        }
      } else {
        abort();
      }
    }, JOURNEY_CONSTANTS.PREFETCH_WALL_TIMEOUT_MS);

    try {
      const response = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({
          mode: "journey",
          ...snapshot,
          requestId,
          ...(forceRetry ? { retry: true } : {}),
        }),
        cache: "no-store",
        signal: controller.signal,
      });
      // HTTP 守卫失败仍可能返回 JSON 错误，不能直接按 SSE 解析。
      const contentType = response.headers.get("content-type") || "";
      if (!response.ok || !contentType.includes("text/event-stream")) {
        let code = "HTTP_" + response.status;
        try {
          const payload = await response.json();
          if (payload && typeof payload.error === "string") code = payload.error;
        } catch { /* 非 JSON 错误体 */ }
        if (isCurrent()) settle(reasonFromCode(code), "error");
        return;
      }
      if (!response.body) {
        if (isCurrent()) settle("invalid-content", "error");
        return;
      }
      const reader = response.body.getReader();
      const textDecoder = new TextDecoder("utf-8");
      const finishFailure = (reason: InsufficientReason, status: "error" | "insufficient") => {
        const available = readyRef.current ?? fallbackRef.current;
        if (available) {
          readyRef.current = available;
          setReadyBundle(available);
          if (continueRequestedRef.current && !lockedRef.current) tryLock(true);
          settle(null, "ready");
        } else {
          settle(reason, status);
        }
      };
      const apply = (result: ReturnType<JourneySseDecoder["push"]>) => {
        if (!isCurrent()) return;
        for (const event of result.accepted) {
          if (event.type === "fallback_ready") {
            if (!fallbackSeenRef.current) {
              fallbackSeenRef.current = true;
              fallbackRef.current = event.bundle;
              setFallbackBundle(event.bundle);
            }
            if (continueRequestedRef.current) tryLock(false);
          } else if (event.type === "ready") {
            readyRef.current = event.bundle;
            setReadyBundle(event.bundle);
            setStatus("ready");
            if (continueRequestedRef.current) tryLock(false);
          } else if (event.type === "insufficient") {
            if (terminalRef.current === null) finishFailure(event.reason, "insufficient");
          } else if (event.type === "error") {
            if (terminalRef.current === null) finishFailure(reasonFromCode(event.code), "error");
          }
        }
        if (result.fatal && terminalRef.current === null) finishFailure("invalid-content", "error");
      };
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          apply(decoder.push(textDecoder.decode(value, { stream: true })));
          if (controller.signal.aborted) break;
        }
        apply(decoder.push(textDecoder.decode()));
        const tail = decoder.finish();
        apply(tail);
        if (isCurrent() && terminalRef.current === null) {
          if (readyRef.current) {
            if (continueRequestedRef.current && !lockedRef.current) tryLock(false);
            setStatus("ready");
            settle(null, "ready");
          } else if (fallbackRef.current) {
            // 断流且已有合格单站：只锁 partial，不伪装正常完成。
            readyRef.current = fallbackRef.current;
            setReadyBundle(fallbackRef.current);
            if (continueRequestedRef.current && !lockedRef.current) tryLock(false);
            settle(null, "ready");
          } else {
            settle("invalid-content", "insufficient");
          }
        }
      } finally {
        try { reader.releaseLock(); } catch { /* 已释放 */ }
      }
    } catch {
      if (isCurrent() && terminalRef.current === null) {
        if (readyRef.current) {
          if (continueRequestedRef.current && !lockedRef.current) tryLock(false);
          settle(null, "ready");
        } else if (fallbackRef.current) {
          readyRef.current = fallbackRef.current;
          setReadyBundle(fallbackRef.current);
          if (continueRequestedRef.current && !lockedRef.current) tryLock(false);
          settle(null, "ready");
        } else {
          settle("network", "error");
        }
      }
    } finally {
      if (isCurrent() && wallTimerRef.current !== null) {
        clearTimeout(wallTimerRef.current);
        wallTimerRef.current = null;
      }
    }
  }, [abort, settle, tryLock]);

  const start = useCallback((snapshot: CheckupQ2Snapshot) => {
    abort();
    clearTimers();
    continueRequestedRef.current = false;
    firstPartRef.current = null;
    fallbackRef.current = null;
    readyRef.current = null;
    terminalRef.current = null;
    fallbackSeenRef.current = false;
    lockedRef.current = false;
    setFallbackBundle(null);
    setReadyBundle(null);
    setLockedBundle(null);
    setTerminalReason(null);
    setWaiting(false);
    setStatus("pending");
    const requestId = newRequestId();
    const signature = signatureOf(snapshot);
    snapshotRef.current = snapshot;
    requestIdRef.current = requestId;
    signatureRef.current = signature;
    void run(snapshot, requestId, signature);
  }, [abort, clearTimers, run]);

  const requestContinue = useCallback((firstPart: CheckupContinuePayload): ContinueDecision => {
    firstPartRef.current = firstPart;
    if (!continueRequestedRef.current) {
      continueRequestedRef.current = true;
      // 六秒 deadline 只设置一次，重复点击不刷新。
      graceTimerRef.current = setTimeout(() => {
        graceTimerRef.current = null;
        if (!aliveRef.current) return;
        const outcome = tryLock(true);
        if (outcome.kind === "insufficient") settle(outcome.reason, "insufficient");
      }, JOURNEY_CONSTANTS.CONTINUE_GRACE_MS);
    }
    const outcome = tryLock(false);
    if (outcome.kind === "wait") setWaiting(true);
    return outcome;
  }, [tryLock, settle]);

  const retry = useCallback(() => {
    const snapshot = snapshotRef.current;
    if (!snapshot) return;
    // 保留本轮真实三问快照，换 requestId、清旧结果；旧尝试永不覆盖新尝试。
    abort();
    clearTimers();
    fallbackRef.current = null;
    readyRef.current = null;
    terminalRef.current = null;
    fallbackSeenRef.current = false;
    lockedRef.current = false;
    setFallbackBundle(null);
    setReadyBundle(null);
    setLockedBundle(null);
    setTerminalReason(null);
    setStatus("pending");
    const requestId = newRequestId();
    const signature = signatureOf(snapshot);
    requestIdRef.current = requestId;
    signatureRef.current = signature;
    if (graceTimerRef.current === null && continueRequestedRef.current) {
      graceTimerRef.current = setTimeout(() => {
        graceTimerRef.current = null;
        if (!aliveRef.current) return;
        const outcome = tryLock(true);
        if (outcome.kind === "insufficient") settle(outcome.reason, "insufficient");
      }, JOURNEY_CONSTANTS.CONTINUE_GRACE_MS);
    }
    void run(snapshot, requestId, signature, true);
  }, [abort, clearTimers, run, tryLock, settle]);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      controllerRef.current?.abort();
      controllerRef.current = null;
      if (wallTimerRef.current !== null) clearTimeout(wallTimerRef.current);
      if (graceTimerRef.current !== null) clearTimeout(graceTimerRef.current);
    };
  }, []);

  return {
    status, fallbackBundle, readyBundle, lockedBundle, terminalReason, waiting,
    start, requestContinue, retry, cancel, reset,
  };
}
