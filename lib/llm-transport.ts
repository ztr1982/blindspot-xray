import { structuredModelOptions } from "./llm-request-options";
import { consumeModelBudget, ServerPolicyError } from "./xray-server-policy";
import { parseModelJson } from "./llm-json";
import { withModelDataBoundary } from "./llm-output-policy";

export type ModelMessage = { role: "system" | "user" | "assistant"; content: string };

export class ModelCallError extends Error {
  constructor(readonly code: string, readonly retryable = false, readonly status = 503, readonly retryAfterMs = 0) {
    super(code);
  }
}

export class ModelSchemaError extends Error {
  constructor(readonly safeHint?: string) {
    super(safeHint || "Model schema validation failed");
  }
}

export interface CreateModelRunOptions {
  maxAttempts?: number;
  /** Fraction of remaining budget given to attempt 1 before trying recovery (default 0.78; use 1 for full primary window). */
  firstAttemptShare?: number;
  maxAttemptTimeoutMs?: number;
  minRetryMs?: number;
}

export interface ModelRun {
  operation: string;
  deadline: number;
  attempts: number;
  maxAttempts: number;
  firstAttemptShare: number;
  maxAttemptTimeoutMs?: number;
  minRetryMs: number;
  lastTruncated?: boolean;
  signal?: AbortSignal;
  lastError?: ModelCallError;
}

export function createModelRun(
  operation: string,
  timeoutMs: number,
  signal?: AbortSignal,
  options: CreateModelRunOptions = {},
): ModelRun {
  const share = typeof options.firstAttemptShare === "number" && Number.isFinite(options.firstAttemptShare)
    ? Math.max(0.2, Math.min(1, options.firstAttemptShare))
    : 0.78;
  return {
    operation,
    deadline: Date.now() + Math.max(0, timeoutMs),
    attempts: 0,
    maxAttempts: Math.max(1, Math.min(3, Math.floor(options.maxAttempts ?? 2))),
    firstAttemptShare: share,
    ...(typeof options.maxAttemptTimeoutMs === "number" && options.maxAttemptTimeoutMs > 0
      ? { maxAttemptTimeoutMs: Math.floor(options.maxAttemptTimeoutMs) }
      : {}),
    minRetryMs: Math.max(300, Math.floor(options.minRetryMs ?? 1200)),
    signal,
  };
}

export function modelCanRetry(run: ModelRun): boolean {
  return (
    run.attempts < run.maxAttempts &&
    !run.signal?.aborted &&
    Date.now() + run.minRetryMs < run.deadline &&
    run.lastError?.retryable !== false
  );
}

export function modelEndpoint(base: string): string {
  try {
    const url = new URL(base.trim());
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) throw new Error();
    const path = url.pathname.replace(/\/+$/, "");
    url.pathname = path.endsWith("/chat/completions") ? path : path + "/chat/completions";
    url.hash = "";
    return url.toString();
  } catch { throw new ModelCallError("MODEL_CONFIGURATION", false); }
}

function modelConfig(secondary: boolean) {
  const apiKey = process.env.LLM_API_KEY?.trim(), base = process.env.LLM_BASE_URL?.trim(), model = process.env.LLM_MODEL?.trim();
  if (!apiKey || !base || !model) throw new ModelCallError("LLM_NOT_CONFIGURED", false);
  const primary = { apiKey, base, model };
  if (!secondary || !process.env.LLM_FALLBACK_MODEL?.trim()) return primary;
  const altBase = process.env.LLM_FALLBACK_BASE_URL?.trim() || base;
  let sameOrigin = false;
  try { sameOrigin = new URL(altBase).origin === new URL(base).origin; } catch { return primary; }
  // Never forward the primary key to a different origin automatically.
  const altKey = process.env.LLM_FALLBACK_API_KEY?.trim() || (sameOrigin ? apiKey : "");
  return altKey ? { apiKey: altKey, base: altBase, model: process.env.LLM_FALLBACK_MODEL!.trim() } : primary;
}

const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

function contentText(value: unknown): string {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return "";
  return value.map(item => record(item) && item.type === "text" && typeof item.text === "string" ? item.text : "").join("");
}

function eventContent(value: unknown, onMeta?: (meta: { truncatedLength?: boolean }) => void): string {
  if (!record(value)) return "";
  if (value.error) throw new ModelCallError("MODEL_STREAM_ERROR", true);
  if (!Array.isArray(value.choices) || !record(value.choices[0])) return "";
  const choice = value.choices[0];
  if (choice.finish_reason === "content_filter") throw new ModelCallError("MODEL_CONTENT_FILTER", false);
  if (choice.finish_reason === "length") onMeta?.({ truncatedLength: true });
  return (
    contentText(record(choice.delta) ? choice.delta.content : undefined) ||
    contentText(record(choice.message) ? choice.message.content : undefined) ||
    contentText(choice.text)
  );
}

function isAbortLike(error: unknown): boolean {
  return Boolean(
    error &&
      typeof error === "object" &&
      "name" in error &&
      ((error as { name?: unknown }).name === "AbortError" || (error as { name?: unknown }).name === "TimeoutError"),
  );
}

async function readWithSignal<T>(work: Promise<T>, signal: AbortSignal, retryableAbort = false): Promise<T> {
  if (signal.aborted) throw new ModelCallError("MODEL_TIMEOUT", retryableAbort);
  let listener: (() => void) | undefined;
  const stopped = new Promise<never>((_, reject) => {
    listener = () => reject(new ModelCallError("MODEL_TIMEOUT", retryableAbort));
    signal.addEventListener("abort", listener, { once: true });
  });
  try {
    return await Promise.race([work, stopped]);
  } catch (error) {
    if (error instanceof ModelCallError) throw error;
    if (isAbortLike(error)) throw new ModelCallError("MODEL_TIMEOUT", retryableAbort);
    throw error;
  } finally {
    if (listener) signal.removeEventListener("abort", listener);
  }
}

/** Handles SSE tails, [DONE] without EOF, and providers returning ordinary JSON or body-less test responses. */
export async function* decodeModelResponse(
  response: Response,
  signal: AbortSignal,
  onMeta?: (meta: { truncatedLength?: boolean }) => void,
): AsyncGenerator<string> {
  if (!response.body) {
    if (typeof (response as { json?: unknown }).json === "function") {
      let envelope: unknown;
      try {
        // Post-header body timeout must not trigger a second paid call.
        envelope = await readWithSignal(response.json(), signal, false);
      } catch (error) {
        if (error instanceof ModelCallError) throw error;
        throw new ModelCallError("MODEL_ENVELOPE_FORMAT", true, 502);
      }
      const delta = eventContent(envelope, onMeta);
      if (delta.length > 128000) throw new ModelCallError("MODEL_RESPONSE_TOO_LARGE", false, 502);
      if (delta) yield delta;
      return;
    }
    throw new ModelCallError("MODEL_EMPTY", true, 502);
  }

  const reader = response.body.getReader(), decoder = new TextDecoder();
  const sse = response.headers.get("content-type")?.includes("text/event-stream");
  let buffer = "", bytes = 0, chars = 0, stopped = false;
  const line = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed.startsWith("data:")) return "";
    const data = trimmed.slice(5).trim();
    if (data === "[DONE]") { stopped = true; return ""; }
    if (!data) return "";
    try { return eventContent(JSON.parse(data), onMeta); }
    catch (error) { if (error instanceof ModelCallError) throw error; throw new ModelCallError("MODEL_STREAM_FORMAT", true, 502); }
  };
  try {
    while (!stopped) {
      // Once headers arrive, a stalled body read must fail without re-spending on a second paid attempt.
      const chunk = await readWithSignal(reader.read(), signal, false);
      if (chunk.done) { buffer += decoder.decode(); break; }
      bytes += chunk.value.byteLength;
      if (bytes > 4 * 1024 * 1024) throw new ModelCallError("MODEL_RESPONSE_TOO_LARGE", false, 502);
      buffer += decoder.decode(chunk.value, { stream: true });
      // Some compatible transports omit the SSE media type. Recognize data/comment/event prefixes.
      if (sse || /^(?:data:|:|event:)/.test(buffer.trimStart())) {
        let end: number;
        while (!stopped && (end = buffer.indexOf("\n")) >= 0) {
          const delta = line(buffer.slice(0, end)); buffer = buffer.slice(end + 1);
          chars += delta.length;
          if (chars > 128000) throw new ModelCallError("MODEL_RESPONSE_TOO_LARGE", false, 502);
          if (delta) yield delta;
        }
        if (buffer.length > 256000) throw new ModelCallError("MODEL_RESPONSE_TOO_LARGE", false, 502);
      } else if (buffer.length > 512000) throw new ModelCallError("MODEL_RESPONSE_TOO_LARGE", false, 502);
    }
    if (!stopped && buffer.trim()) {
      if (sse || buffer.trimStart().startsWith("data:")) {
        const delta = line(buffer);
        if (chars + delta.length > 128000) throw new ModelCallError("MODEL_RESPONSE_TOO_LARGE", false, 502);
        if (delta) yield delta;
      } else {
        let envelope: unknown;
        try { envelope = JSON.parse(buffer); } catch { throw new ModelCallError("MODEL_ENVELOPE_FORMAT", true, 502); }
        const delta = eventContent(envelope, onMeta);
        if (chars + delta.length > 128000) throw new ModelCallError("MODEL_RESPONSE_TOO_LARGE", false, 502);
        if (delta) yield delta;
      }
    }
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export interface CallOptions {
  run: ModelRun;
  messages: ModelMessage[];
  maxTokens: number;
  temperature?: number;
  stream?: boolean;
  onDelta?: (delta: string) => void;
}

export function diagnostic(run: ModelRun, code: string) {
  // Only fixed operation names, reason codes and counts. No prompts, responses, URLs or credentials.
  console.warn("[ai-recovery]", JSON.stringify({
    operation: run.operation.replace(/[^a-z0-9_.-]/gi, "").slice(0, 64),
    attempt: run.attempts,
    code: code.replace(/[^A-Z0-9_]/gi, "_").slice(0, 48),
  }));
}

async function pauseRetry(run: ModelRun, error: ModelCallError) {
  if (!modelCanRetry(run)) throw error;
  const delay = error.retryAfterMs || 180;
  if (delay > 4000 || Date.now() + delay + run.minRetryMs >= run.deadline) throw error;
  await readWithSignal(
    new Promise(resolve => setTimeout(resolve, delay)),
    run.signal ?? AbortSignal.timeout(Math.max(1, run.deadline - Date.now())),
    false,
  );
}

export async function* streamModelText(options: CallOptions): AsyncGenerator<string> {
  const { run } = options;
  while (run.attempts < run.maxAttempts) {
    if (run.signal?.aborted) throw new ModelCallError("MODEL_ABORTED", false);
    const remaining = run.deadline - Date.now();
    if (remaining <= 0) throw new ModelCallError("MODEL_TIMEOUT", false);
    const config = modelConfig(run.attempts > 0);
    const endpoint = modelEndpoint(config.base);
    await consumeModelBudget(); // Includes every actual retry/secondary request.
    if (run.signal?.aborted || Date.now() >= run.deadline) throw new ModelCallError("MODEL_TIMEOUT", false);
    run.attempts++;
    run.lastTruncated = false;
    const available = Math.max(1, run.deadline - Date.now());
    const share = run.attempts < run.maxAttempts && available > 4000 ? run.firstAttemptShare : 1;
    const rawBudget = share >= 1 ? available : Math.max(2000, Math.floor(available * share));
    const attemptTimeoutMs = run.maxAttemptTimeoutMs ? Math.min(run.maxAttemptTimeoutMs, rawBudget) : rawBudget;
    const attemptSignal = AbortSignal.timeout(Math.max(1, attemptTimeoutMs));
    const signal = run.signal ? AbortSignal.any([run.signal, attemptSignal]) : attemptSignal;
    let emitted = false;
    let headersReceived = false;
    try {
      const response = await readWithSignal(fetch(endpoint, {
        method: "POST", redirect: "error", signal,
        headers: { Authorization: "Bearer " + config.apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: config.model,
          ...structuredModelOptions(config.base, config.model),
          temperature: options.temperature ?? 0.2,
          max_tokens: options.maxTokens,
          stream: options.stream === true,
          messages: withModelDataBoundary(options.messages),
        }),
      }), signal, share < 1);
      headersReceived = true;
      if (!response.ok) {
        void response.body?.cancel().catch(() => {});
        const after = Number(response.headers.get("retry-after"));
        throw new ModelCallError(
          "MODEL_HTTP_" + response.status,
          [408, 425, 429, 500, 502, 503, 504].includes(response.status),
          response.status,
          Number.isFinite(after) && after > 0 ? after * 1000 : 0,
        );
      }
      for await (const delta of decodeModelResponse(response, signal, (meta) => {
        if (meta.truncatedLength) run.lastTruncated = true;
      })) {
        emitted = true;
        options.onDelta?.(delta);
        yield delta;
      }
      if (!emitted) throw new ModelCallError("MODEL_EMPTY", true, 502);
      run.lastError = undefined;
      return;
    } catch (error) {
      if (error instanceof ServerPolicyError) throw error;
      const known = run.signal?.aborted
        ? new ModelCallError("MODEL_ABORTED", false)
        : error instanceof ModelCallError
          ? error
          : new ModelCallError(
              signal.aborted ? "MODEL_TIMEOUT" : "MODEL_NETWORK",
              !(headersReceived && isAbortLike(error)) && !(signal.aborted && share >= 1),
            );
      run.lastError = known;
      diagnostic(run, known.code);
      // Never replay a partial stream and duplicate already accepted items.
      if (emitted || !known.retryable || !modelCanRetry(run)) throw known;
      await pauseRetry(run, known);
    }
  }
  throw run.lastError ?? new ModelCallError("MODEL_ATTEMPTS_EXHAUSTED", false);
}

export async function completeModelText(options: CallOptions): Promise<string> {
  let text = "";
  for await (const delta of streamModelText(options)) text += delta;
  return text;
}

export async function completeModelJson<T = unknown>(
  options: CallOptions,
  validate?: (value: unknown) => T,
): Promise<T> {
  while (options.run.attempts < options.run.maxAttempts) {
    const text = await completeModelText(options);
    try {
      const parsed = parseModelJson(text);
      return validate ? validate(parsed) : (parsed as T);
    } catch (error) {
      if (error instanceof ServerPolicyError) throw error;
      const code = options.run.lastTruncated ? "MODEL_OUTPUT_TRUNCATED" : "MODEL_OUTPUT_INVALID";
      const failure = new ModelCallError(code, true, 502);
      options.run.lastError = failure;
      diagnostic(options.run, failure.code);
      if (!modelCanRetry(options.run)) throw failure;
      const extraHint = error instanceof ModelSchemaError && error.safeHint ? ` Hint: ${error.safeHint}` : "";
      options = {
        ...options,
        messages: [
          ...options.messages,
          {
            role: "user",
            content:
              "The previous output failed JSON/schema validation. Return one complete JSON value matching the requested schema, with every required field. Keep source quotes exactly unchanged; do not add facts or commentary." +
              extraHint,
          },
        ],
      };
    }
  }
  throw options.run.lastError ?? new ModelCallError("MODEL_ATTEMPTS_EXHAUSTED", false);
}
