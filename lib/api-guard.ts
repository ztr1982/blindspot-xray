import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { NextRequest, NextResponse } from "next/server";
import { isHostedRuntime } from "./cloud-runtime";
import { reserveWindow } from "./prism-store";
import { policyError, ServerPolicyError } from "./xray-server-policy";
import { BodyReadError, readBoundedText } from "./http-body";

interface PostGuardOptions {
  skipRateLimit?: boolean;
  expectedOrigin?: string;
}

export function assertSameOrigin(request: NextRequest, expectedOrigin?: string) {
  const origin = request.headers.get("origin");
  try {
    const parsed = new URL(origin || "");
    const configured = isHostedRuntime() && process.env.NEXT_PUBLIC_APP_URL ? new URL(process.env.NEXT_PUBLIC_APP_URL).origin : null;
    const expected = expectedOrigin ?? configured ?? request.nextUrl.protocol + "//" + request.headers.get("host");
    if (parsed.origin !== origin || parsed.origin !== expected ||
        request.headers.get("sec-fetch-site") === "cross-site") throw new Error("origin");
  } catch {
    throw new ServerPolicyError("INVALID_ORIGIN", 403, "请从作品页面重新操作。 / Please submit from this site.");
  }
}
function clientIdentity(request: NextRequest): string {
  // Only trust a header that the deployed ingress REPLACES. Never trust arbitrary client X-Forwarded-For.
  const header = process.env.VERCEL ? "x-vercel-forwarded-for" : process.env.TRUSTED_IP_HEADER;
  let value = header && ["x-vercel-forwarded-for", "x-real-ip", "cf-connecting-ip", "x-forwarded-for"].includes(header)
    ? request.headers.get(header)?.split(",").at(-1)?.trim() : undefined;
  if (!value || !isIP(value)) value = isHostedRuntime() ? "unverified-ingress" : "local";
  return createHash("sha256").update(value).digest("hex");
}
export const MAX_BODY_BYTES = 65536;

export async function enforceIpRateLimit(
  request: NextRequest,
  bucket: "ip" | "warm" | "ingress" | "read" | "personal" = "ip",
) {
  try {
    const configured = Number(process.env.IP_RATE_LIMIT);
    const defaultLimit = (bucket === "read" || bucket === "personal") ? 120 : bucket === "warm" ? 60 : 45;
    const configuredValid = Number.isSafeInteger(configured) && configured > 0;
    const ordinaryLimit = configuredValid ? Math.min(configured, 1000) : defaultLimit;
    const limit = bucket === "ingress" ? Math.min(1000, ordinaryLimit * 4)
      : (bucket === "read" || bucket === "personal") && configuredValid ? Math.min(1000, ordinaryLimit * (bucket === "personal" ? 12 : 6)) : ordinaryLimit;
    const prefix = bucket + ":";
    if (!await reserveWindow(prefix + clientIdentity(request), limit, 600))
      throw new ServerPolicyError("IP_RATE_LIMIT", 429, "请求太频繁，请十分钟后重试。 / Too many requests; please try again later.");
  } catch (error) { throw policyError(error); }
}

export async function guardJsonPost(
  request: NextRequest,
  legacyBudget = false,
  options?: PostGuardOptions & { rateBucket?: "ip" | "ingress" | "personal" },
) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json")
    throw new ServerPolicyError("EXPECTED_JSON", 415, "请通过作品页面提交 JSON。");
  await guardSameOriginPost(request, options);
}

export async function guardSameOriginPost(
  request: NextRequest,
  options?: PostGuardOptions & { rateBucket?: "ip" | "ingress" | "personal" },
) {
  if (request.method !== "POST") throw new ServerPolicyError("METHOD_NOT_ALLOWED", 405, "请使用本站提交按钮。");
  assertSameOrigin(request, options?.expectedOrigin);
  await enforceIpRateLimit(request, options?.rateBucket ?? "ip");
  const length = request.headers.get("content-length");
  if (length && (!/^\d+$/.test(length) || Number(length) > MAX_BODY_BYTES))
    throw new ServerPolicyError("REQUEST_TOO_LARGE", 413, "请求内容过长，请精简后重试。");
}

export async function readRequestText(request: Request, maxBytes = MAX_BODY_BYTES): Promise<string> {
  try { return await readBoundedText(request.body, maxBytes); }
  catch (error) {
    if (error instanceof BodyReadError) {
      throw new ServerPolicyError(
        error.code === "BODY_TOO_LARGE" ? "REQUEST_TOO_LARGE" : "REQUEST_TIMEOUT",
        error.code === "BODY_TOO_LARGE" ? 413 : 408,
        error.code === "BODY_TOO_LARGE" ? "请求内容过长，请精简后重试。 / Request is too large." : "请求读取超时，请重试。 / Request timed out.",
      );
    }
    throw new ServerPolicyError("INVALID_BODY", 400, "请求读取失败，请重新提交。 / Please submit again.");
  }
}

export async function enforceSessionReadLimit(sessionId: string) {
  try {
    const identity = createHash("sha256").update(sessionId).digest("hex");
    if (!await reserveWindow("session-read:" + identity, 60, 600))
      throw new ServerPolicyError("SESSION_RATE_LIMIT", 429, "读取太频繁，请稍后重试。 / Too many reads; please retry later.");
  } catch (error) { throw policyError(error); }
}
export function policyErrorResponse(error: unknown) {
  const known = error instanceof ServerPolicyError ? error : policyError(error);
  return NextResponse.json({ error: known.code, message: known.message },
    { status: known.status, headers: { "Cache-Control": "private, no-store", ...(known.status === 429 ? { "Retry-After": "600" } : {}) } });
}
