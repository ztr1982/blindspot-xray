import { isHostedRuntime } from "./cloud-runtime";
import { parseZhihuJson, ZhihuUserError } from "@/lib/zhihu";
export { parseZhihuJson, ZhihuUserError } from "@/lib/zhihu";
import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { deleteStored, hasSharedStore, readStored, takeStored, writeStored } from "@/lib/prism-store";

export const sessionCookie = "vp_zhihu_session";
export const stateCookie = "vp_zhihu_state";
export const privateHeaders = { "Cache-Control": "private, no-store", "Vary": "Cookie" };

export interface ZhihuSession {
  id: string;
  accessToken: string;
  expiresAt: number;
  user: { id: string; name: string };
}

export function oauthConfiguration() {
  const appId = process.env.ZHIHU_OAUTH_APP_ID?.trim();
  const appKey = process.env.ZHIHU_OAUTH_APP_KEY?.trim();
  const redirectUri = process.env.ZHIHU_OAUTH_REDIRECT_URI?.trim();
  if (!appId || !appKey || !redirectUri) return null;
  try {
    const url = new URL(redirectUri);
    if (url.pathname !== "/api/auth/zhihu/callback" || url.search || url.hash || url.username || url.password) return null;
    if (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) return null;
    if (isHostedRuntime() && !hasSharedStore()) return null;
    return { appId, appKey, redirectUri, origin: url.origin, secure: url.protocol === "https:" };
  } catch {
    return null;
  }
}

export function publicConfiguration() {
  return {
    loginReady: Boolean(oauthConfiguration()),
    favoritesReady: Boolean(process.env.ZHIHU_ACCESS_SECRET?.trim()),
  };
}

export function cookieOptions(maxAge: number) {
  return { httpOnly: true, secure: oauthConfiguration()?.secure ?? true, sameSite: "lax" as const, path: "/", maxAge };
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function sessionStorageId(cookieId: string): string {
  return createHash("sha256").update(cookieId).digest("hex");
}

function sessionKey(): Buffer {
  const secret = process.env.ZHIHU_OAUTH_APP_KEY?.trim();
  if (!secret) throw new Error("OAuth storage key is unavailable");
  return createHash("sha256").update("xray:oauth-session:v1\0").update(secret).digest();
}

function sessionBinding(session: Pick<ZhihuSession, "id" | "user" | "expiresAt">): Buffer {
  return Buffer.from(JSON.stringify(["xray-session-v1", session.id, session.user.id, session.expiresAt]));
}

function sealToken(token: string, session: Pick<ZhihuSession, "id" | "user" | "expiresAt">): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", sessionKey(), iv);
  cipher.setAAD(sessionBinding(session));
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join(".");
}

function openToken(session: ZhihuSession): string | null {
  try {
    const parts = session.accessToken.split(".");
    if (parts.length !== 4 || parts[0] !== "v1") return null;
    const iv = Buffer.from(parts[1], "base64url"), tag = Buffer.from(parts[2], "base64url");
    if (iv.length !== 12 || tag.length !== 16) return null;
    const decipher = createDecipheriv("aes-256-gcm", sessionKey(), iv);
    decipher.setAAD(sessionBinding(session));
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(Buffer.from(parts[3], "base64url")), decipher.final()]).toString("utf8") || null;
  } catch { return null; }
}

export async function readSession(): Promise<ZhihuSession | null> {
  const cookieId = (await cookies()).get(sessionCookie)?.value;
  if (!cookieId || !/^[a-f0-9]{64}$/.test(cookieId)) return null;
  const id = sessionStorageId(cookieId);
  const session = await readStored<ZhihuSession>("session:" + id);
  if (!session || session.id !== id || !Number.isFinite(session.expiresAt) || session.expiresAt <= Date.now() ||
      typeof session.accessToken !== "string" || !session.user || typeof session.user.id !== "string" ||
      typeof session.user.name !== "string") return null;
  const accessToken = openToken(session);
  return accessToken ? { ...session, accessToken } : null;
}

export async function requireSession() {
  const session = await readSession();
  if (!session) throw new ZhihuUserError("LOGIN_REQUIRED", 401, "请先登录知乎，再查看自己的收藏夹。");
  return session;
}

export function checkSameOrigin(request: NextRequest) {
  const requestUrl = new URL(request.url);
  requestUrl.host = request.headers.get("host") ?? requestUrl.host;
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  const expected = oauthConfiguration()?.origin ?? (configured ? new URL(configured).origin : requestUrl.origin);
  if (request.headers.get("origin") !== expected || request.headers.get("sec-fetch-site") === "cross-site") {
    throw new ZhihuUserError("INVALID_ORIGIN", 403, "请从本站重新操作。");
  }
}

export function userErrorResponse(error: unknown) {
  const known = error instanceof ZhihuUserError;
  return NextResponse.json({
    error: known ? error.code : "ZHIHU_UNAVAILABLE",
    message: known ? error.message : "知乎或会话服务暂时不可用，请稍后再试。",
  }, { status: known ? error.status : 503, headers: privateHeaders });
}

export async function startAuthorization(request: NextRequest) {
  checkSameOrigin(request);
  const config = oauthConfiguration();
  if (!config) throw new ZhihuUserError("OAUTH_NOT_CONFIGURED", 503, "知乎登录尚在配置中，你可以先体验首页的真实案例。");
  const nonce = randomBytes(32).toString("hex");
  await writeStored("oauth:" + nonce, { redirectUri: config.redirectUri }, 600);
  const target = new URL("https://openapi.zhihu.com/authorize");
  target.search = new URLSearchParams({ app_id: config.appId, response_type: "code", redirect_uri: config.redirectUri, state: nonce }).toString();
  const response = NextResponse.redirect(target, 303);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.cookies.set(stateCookie, nonce, cookieOptions(600));
  return response;
}

export async function finishAuthorization(request: NextRequest) {
  const config = oauthConfiguration();
  if (!config) throw new ZhihuUserError("OAUTH_NOT_CONFIGURED", 503, "知乎登录尚未配置完成。");
  const nonce = request.cookies.get(stateCookie)?.value ?? "";
  const state = request.nextUrl.searchParams.get("state") ?? "";
  if (!/^[a-f0-9]{64}$/.test(nonce) || !safeEqual(nonce, state)) {
    throw new ZhihuUserError("OAUTH_STATE_INVALID", 400, "授权关联校验失败，请重新登录。若重复出现，请联系项目维护者核对知乎回调参数。");
  }
  const attempt = await takeStored<{ redirectUri: string }>("oauth:" + nonce);
  if (!attempt || attempt.redirectUri !== config.redirectUri) {
    throw new ZhihuUserError("OAUTH_EXPIRED", 400, "这次授权已过期，请重新登录。");
  }
  const code = request.nextUrl.searchParams.get("authorization_code") ?? request.nextUrl.searchParams.get("code");
  if (!code || code.length > 2048 || request.nextUrl.searchParams.has("error")) {
    throw new ZhihuUserError("OAUTH_DECLINED", 400, "本次授权未完成，你可以重新登录。");
  }
  const tokenResponse = await fetch("https://openapi.zhihu.com/access_token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ app_id: config.appId, app_key: config.appKey, grant_type: "authorization_code", redirect_uri: config.redirectUri, code }),
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000),
  });
  if (!tokenResponse.ok) throw new ZhihuUserError("OAUTH_EXCHANGE_FAILED", 502, "知乎授权交换失败，请重新登录。");
  const tokenResult = await tokenResponse.json();
  const token = tokenResult.access_token ?? tokenResult.data?.access_token;
  const expires = Number(tokenResult.expires_in ?? tokenResult.data?.expires_in);
  if (typeof token !== "string" || !token || !Number.isFinite(expires) || expires <= 0) {
    throw new ZhihuUserError("OAUTH_EXCHANGE_FAILED", 502, "知乎未返回有效授权，请重新登录。");
  }
  const profileResponse = await fetch("https://openapi.zhihu.com/user", {
    headers: { Authorization: "Bearer " + token },
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000),
  });
  if (!profileResponse.ok) throw new ZhihuUserError("OAUTH_PROFILE_FAILED", 502, "暂时无法读取知乎账号信息。");
  const raw = parseZhihuJson(await profileResponse.text());
  const profile = (raw.data && typeof raw.data === "object" ? raw.data : raw) as Record<string, unknown>;
  const id = typeof profile.hash_id === "string" && profile.hash_id ? profile.hash_id : profile.uid;
  if ((typeof id !== "string" && typeof id !== "number") || !String(id)) {
    throw new ZhihuUserError("OAUTH_PROFILE_FAILED", 502, "知乎没有返回有效用户身份，请重新授权。");
  }
  const seconds = Math.max(1, Math.floor(Math.min(expires, 86400)));
  const sessionId = randomBytes(32).toString("hex");
  const storedId = sessionStorageId(sessionId);
  const old = await readSession();
  if (old) await deleteStored("session:" + old.id);
  const session = {
    id: storedId, expiresAt: Date.now() + seconds * 1000,
    user: { id: String(id), name: typeof profile.fullname === "string" ? profile.fullname.slice(0, 100) : "知乎用户" },
  };
  await writeStored("session:" + storedId, { ...session, accessToken: sealToken(token, session) } satisfies ZhihuSession, seconds);
  const response = NextResponse.redirect(new URL("/favorites", config.origin), 303);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.cookies.set(sessionCookie, sessionId, cookieOptions(seconds));
  response.cookies.set(stateCookie, "", cookieOptions(0));
  return response;
}

export async function logout(request: NextRequest) {
  checkSameOrigin(request);
  const session = await readSession();
  if (session) await deleteStored("session:" + session.id);
  const response = NextResponse.redirect(new URL("/favorites", oauthConfiguration()?.origin ?? request.nextUrl.origin), 303);
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(sessionCookie, "", cookieOptions(0));
  response.cookies.set(stateCookie, "", cookieOptions(0));
  return response;
}
