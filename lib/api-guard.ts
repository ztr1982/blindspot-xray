import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { NextRequest, NextResponse } from "next/server";
import { isHostedRuntime } from "./cloud-runtime";
import { reserveWindow } from "./prism-store";
import { consumeAnalysisBudget, policyError, ServerPolicyError } from "./xray-server-policy";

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
  bucket: "ip" | "warm" = "ip",
) {
  try {
    const configured = Number(process.env.IP_RATE_LIMIT);
    const defaultLimit = bucket === "warm" ? 60 : 45;
    const limit = Number.isSafeInteger(configured) && configured > 0 ? Math.min(configured, 1000) : defaultLimit;
    const prefix = bucket === "warm" ? "warm:" : "ip:";
    if (!await reserveWindow(prefix + clientIdentity(request), limit, 600))
      throw new ServerPolicyError("IP_RATE_LIMIT", 429, "请求太频繁，请十分钟后重试。 / Too many requests; please try again later.");
  } catch (error) { throw policyError(error); }
}

export async function guardJsonPost(
  request: NextRequest,
  legacyBudget = false,
  options?: PostGuardOptions,
) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json")
    throw new ServerPolicyError("EXPECTED_JSON", 415, "请通过作品页面提交 JSON。");
  await guardSameOriginPost(request, options);
  if (legacyBudget) await consumeAnalysisBudget();
}

export async function guardSameOriginPost(
  request: NextRequest,
  options?: PostGuardOptions,
) {
  if (request.method !== "POST") throw new ServerPolicyError("METHOD_NOT_ALLOWED", 405, "请使用本站提交按钮。");
  assertSameOrigin(request, options?.expectedOrigin);
  const length = request.headers.get("content-length");
  if (length && (!/^\d+$/.test(length) || Number(length) > MAX_BODY_BYTES))
    throw new ServerPolicyError("REQUEST_TOO_LARGE", 413, "请求内容过长，请精简后重试。");
  if (!options?.skipRateLimit) {
    await enforceIpRateLimit(request, "ip");
  }
}
export function policyErrorResponse(error: unknown) {
  const known = error instanceof ServerPolicyError ? error : policyError(error);
  return NextResponse.json({ error: known.code, message: known.message },
    { status: known.status, headers: { "Cache-Control": "private, no-store", ...(known.status === 429 ? { "Retry-After": "600" } : {}) } });
}
