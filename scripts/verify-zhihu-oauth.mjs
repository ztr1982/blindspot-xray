// Local integration checks. No .env is loaded and no real upstream is contacted.
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import ts from "typescript";
import { oauthAppKeyStorage, openOAuthAppKey, sealOAuthAppKey } from "../lib/zhihu-oauth-app-key.mjs";

const require = createRequire(import.meta.url);
const directory = mkdtempSync(join(tmpdir(), "prism-oauth-check-"));
const fileUrl = (name) => pathToFileURL(join(directory, name)).href;
const mockHeaders = fileUrl("headers.mjs");
writeFileSync(join(directory, "headers.mjs"), "export function cookies(){return {get(name){const value=globalThis.__prismCookies[name];return value?{value}:undefined}}}");
globalThis.__prismCookies = {};
const baseFixture = JSON.parse(readFileSync(new URL("../data/fixtures/kaoyan.json", import.meta.url), "utf8"));
globalThis.__prismArticleCalls = 0;
globalThis.__prismAnalyze = async (input) => {
  globalThis.__prismArticleCalls++;
  if (input.answers.length === 1) assert.equal(input.answers[0].summary, "如果你可以投入一年的学习时间，可以先整理作品，再根据岗位要求逐步探索转行方向。");
  return { ...baseFixture, questionId: input.questionId, title: input.knownTitle, dimensionNames: { time: "时间投入" }, cards: input.answers.map((answer) => ({ ...baseFixture.cards[0], ...answer })), answerCount: input.answers.length };
};

const modules = [
  "lib/cloud-runtime.ts", "lib/prism-store.ts", "lib/xray-server-policy.ts", "lib/zhihu-oauth.ts", "lib/zhihu-favorites.ts", "lib/zhihu.ts",
  "lib/prism-live.ts", "lib/prism-fixtures.ts", "components/prism-constants.ts",
  "lib/ai-exploration.ts", "lib/llm-transport.ts", "lib/llm-json.ts", "lib/llm-request-options.ts", "lib/llm-output-policy.ts",
  "app/api/auth/zhihu/callback/route.ts", "lib/api-guard.ts", "app/login/route.ts", "app/api/auth/zhihu/login/route.ts", "app/api/auth/zhihu/logout/route.ts", "app/api/zhihu/favorites/route.ts",
];
for (const name of modules) {
  let source = readFileSync(new URL("../" + name, import.meta.url), "utf8");
  if (name === "lib/prism-fixtures.ts") {
    source = "export const PRISM_CASES=[]; export function findPrismFixture(){return null;}";
  }
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022, importsNotUsedAsValues: ts.ImportsNotUsedAsValues.Remove },
  }).outputText.replace(/(["'])@\/([^"']+)\1/g, (_match, _quote, target) =>
    JSON.stringify(target.endsWith(".mjs") ? new URL("../" + target, import.meta.url).href : fileUrl(target + ".mjs")))
    .replace(/(["'])next\/headers\1/g, JSON.stringify(mockHeaders))
    .replace(/(["'])next\/server\1/g, JSON.stringify(pathToFileURL(require.resolve("next/server")).href));
  const linked = compiled.replace(/(["'])\.\/([^"']+)\1/g, (_match, _quote, target) => JSON.stringify(fileUrl("lib/" + target + ".mjs")));
  const output = join(directory, name.replace(/\.ts$/, ".mjs"));
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, linked);
}
writeFileSync(join(directory, "lib/analyzer.mjs"), "export const scorePrismSummary=()=>1;export const analyzeLiveQuestion=(input)=>globalThis.__prismAnalyze(input);");

const oauth = await import(fileUrl("lib/zhihu-oauth.mjs"));
const oauthCallback = await import(fileUrl("app/api/auth/zhihu/callback/route.mjs"));
const oauthLogin = await import(fileUrl("app/api/auth/zhihu/login/route.mjs"));
const previewLogin = await import(fileUrl("app/login/route.mjs"));
const oauthLogout = await import(fileUrl("app/api/auth/zhihu/logout/route.mjs"));
const favoritesRoute = await import(fileUrl("app/api/zhihu/favorites/route.mjs"));
const store = await import(fileUrl("lib/prism-store.mjs"));
const favorites = await import(fileUrl("lib/zhihu-favorites.mjs"));
const { NextRequest } = await import(pathToFileURL(require.resolve("next/server")).href);
const origin = "https://xray-test.aiworks.site";
process.env.ZHIHU_OAUTH_APP_ID = "test-app";
process.env.ZHIHU_OAUTH_APP_KEY = "test-app-key";
process.env.ZHIHU_OAUTH_REDIRECT_URI = origin + "/api/auth/zhihu/callback";
process.env.ZHIHU_ACCESS_SECRET = "test-application-secret";
process.env.VERCEL = "1";
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.UPSTASH_REDIS_REST_TOKEN;
assert.equal((await oauth.publicConfiguration()).loginReady, false, "serverless needs shared session storage");
assert.equal(await store.readStored("missing-analysis"), null, "unconfigured public reads can show a graceful empty state");
await assert.rejects(() => store.writeStored("unsafe-session", { token: "test" }, 60), /共享存储/, "serverless session writes still require shared storage");
process.env.UPSTASH_REDIS_REST_URL = "https://redis-test.invalid";
process.env.UPSTASH_REDIS_REST_TOKEN = "test-store-token";
process.env.DAILY_LIVE_LIMIT = "3";
process.env.LLM_API_KEY = "test-model-key";
process.env.LLM_BASE_URL = "https://model-test.invalid";
process.env.LLM_MODEL = "test-model";
const redis = new Map();
const providerCalls = [];
let aliceUpdated = false;
const jsonResponse = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json" } });
globalThis.fetch = async (target, init = {}) => {
  const url = new URL(String(target));
  if (url.hostname === "redis-test.invalid") {
    assert.equal(init.headers.Authorization, "Bearer test-store-token");
    const [op, key, value] = JSON.parse(init.body);
    if (op === "SET") { if (JSON.parse(init.body).includes("NX") && redis.has(key)) return jsonResponse({ result: null }); redis.set(key, value); return jsonResponse({ result: "OK" }); }
    if (op === "GET") return jsonResponse({ result: redis.get(key) ?? null });
    if (op === "GETDEL" || op === "DEL") {
      const result = redis.get(key) ?? null; redis.delete(key);
      return jsonResponse({ result: op === "DEL" ? Number(result !== null) : result });
    }
    if (op === "EVAL") {
      const args = JSON.parse(init.body);
      if (!args[1].includes("INCR")) return jsonResponse({ result: redis.get(args[3]) === args[4] ? Number(redis.delete(args[3])) : 0 });
      const count = Number(redis.get(args[3]) ?? 0) + 1;
      redis.set(args[3], String(count));
      return jsonResponse({ result: count });
    }
    throw new Error("Unexpected Redis command");
  }
  providerCalls.push(url.pathname);
  if (url.hostname === "openapi.zhihu.com") {
    if (url.pathname === "/access_token") {
      const params = new URLSearchParams(init.body);
      assert.equal(params.get("app_key"), "test-app-key");
      assert.equal(params.get("redirect_uri"), process.env.ZHIHU_OAUTH_REDIRECT_URI);
      return jsonResponse({ code: 20000, access_token: "test-token-" + params.get("code"), expires_in: 3600 });
    }
    if (url.pathname === "/user") {
      const headers = new Headers(init.headers);
      const token = headers.get("authorization");
      const user = token.endsWith("A") ? "A" : "B";
      return jsonResponse({ code: 20000, hash_id: user, fullname: "User " + user });
    }
  }
  assert.equal(url.hostname, "developer.zhihu.com", "Only official upstreams are allowed");
  const headers = new Headers(init.headers);
  assert.equal(headers.get("authorization"), "Bearer test-application-secret");
  assert.match(headers.get("x-request-timestamp"), /^\d+$/);
  const token = headers.get("x-oauth-token");
  if (url.pathname.startsWith("/api/v1/content/")) {
    assert.equal(token, null, "Public APIs use only the app credential");
    if (url.pathname.endsWith("/question_answers")) {
      assert.equal(url.searchParams.get("QuestionUrl"), "https://www.zhihu.com/question/2098518930415473125");
      return jsonResponse({ Code: 0, Data: { Items: baseFixture.cards.map((card) => ({ Url: card.url, Summary: card.summary })) } });
    }
    if (url.pathname.endsWith("/zhihu_search")) {
      assert.equal(url.searchParams.get("Count"), "10");
      return jsonResponse({ Code: 0, Data: { Items: [{ Url: baseFixture.cards[0].url, Title: baseFixture.title, AuthorName: "Public author", VoteUpCount: 9 }] } });
    }
    throw new Error("Unexpected public API");
  }
  assert.ok(token, "Every favorites request must carry this user's token");
  const user = token.endsWith("A") ? "A" : "B";
  const updated = user === "A" && aliceUpdated ? " updated" : "";
  if (url.pathname.endsWith("/favlists")) {
    return new Response('{"Code":0,"Data":{"Items":[{"UrlToken":90071992547409931,"Title":"'+user+' folder'+updated+'","IsPublic":true},{"UrlToken":3,"Title":"Private","IsPublic":false}]}}');
  }
  if (url.pathname.endsWith("/favlist_contents")) {
    assert.equal(url.searchParams.get("FavlistUrlToken"), "90071992547409931");
    return jsonResponse({ Code: 0, Data: {
      Items: [{ ContentType: "article", Url: "https://zhuanlan.zhihu.com/p/12345", Title: user + " article" + updated,
        Summary: "如果你可以投入一年的学习时间，可以先整理作品，再根据岗位要求逐步探索转行方向。", LikeCount: 4, Author: { Name: "Writer " + user } }],
      Paging: { IsEnd: false, NextOffset: "20" },
    } });
  }
  throw new Error("Unexpected upstream path " + url.pathname);
};

const post = (path, extra = {}) => new NextRequest(origin + path, { method: "POST", headers: { origin, ...extra } });
const proxyPost = (path, extra = {}) => new NextRequest("http://0.0.0.0:9000" + path, { method: "POST", headers: { origin, ...extra } });
const sessionCookies = new Map();
const registeredCallback = process.env.ZHIHU_OAUTH_REDIRECT_URI;
delete process.env.ZHIHU_OAUTH_REDIRECT_URI;
try {
  const failedCallback = await oauthCallback.GET(new NextRequest("https://0.0.0.0:9000/api/auth/zhihu/callback?error=access_denied", {
    headers: { host: "prism-test.invalid" },
  }));
  assert.equal(failedCallback.status, 303);
  assert.equal(failedCallback.headers.get("location"), "/favorites?login=failed", "failure redirects stay on the browser's public host");
  assert.equal(failedCallback.headers.get("cache-control"), "no-store");
  assert.equal(failedCallback.cookies.get(oauth.stateCookie)?.maxAge, 0);
} finally {
  process.env.ZHIHU_OAUTH_REDIRECT_URI = registeredCallback;
}
assert.equal((await oauth.publicConfiguration()).loginReady, true, "runtime secret configuration still works");
delete process.env.ZHIHU_OAUTH_APP_KEY;
const envelopeKey = Buffer.alloc(32, 17).toString("base64url");
const appKeyEnvelope = sealOAuthAppKey("test-app", "test-app-key", envelopeKey);
assert.equal(appKeyEnvelope.includes("test-app-key"), false);
assert.equal(openOAuthAppKey("another-app", appKeyEnvelope, envelopeKey), null, "secret is bound to the registered app");
const changedEnvelope = appKeyEnvelope.split(".");
changedEnvelope[2] = Buffer.alloc(16, 4).toString("base64url");
process.env.ZHIHU_OAUTH_CONFIG_KEY = envelopeKey;
redis.set(oauthAppKeyStorage, changedEnvelope.join("."));
assert.equal((await oauth.publicConfiguration()).loginReady, false, "modified ciphertext fails closed");
redis.set(oauthAppKeyStorage, appKeyEnvelope);
assert.deepEqual(await oauth.publicConfiguration(), { loginReady: true, loginOrigin: origin, favoritesReady: true });
await assert.rejects(() => oauth.startAuthorization(new NextRequest(origin + "/login", { method: "POST", headers: { origin: "https://attacker.invalid" } })), (error) => error.status === 403);
const browserHeaders = { accept: "application/json", "sec-fetch-site": "same-origin" };
const withoutOrigin = await oauthLogin.POST(proxyPost("/api/auth/zhihu/login", { ...browserHeaders, origin: "null" }));
assert.equal(withoutOrigin.status, 403, "the browser response option must not permit an opaque origin");
const crossSite = await oauthLogin.POST(proxyPost("/api/auth/zhihu/login", { ...browserHeaders, "sec-fetch-site": "cross-site" }));
assert.equal(crossSite.status, 403, "cross-site OAuth requests must remain blocked");
const blockedNavigation = await oauthLogin.POST(proxyPost("/api/auth/zhihu/login", {
  accept: "text/html", origin: "null", "sec-fetch-mode": "navigate",
}));
assert.equal(blockedNavigation.headers.get("location"), "/favorites?login=failed", "a blocked browser submission shows the app's retry message");
assert.equal(blockedNavigation.cookies.get(oauth.stateCookie), undefined);
const browserLogin = await oauthLogin.POST(proxyPost("/api/auth/zhihu/login", { "sec-fetch-site": "same-origin" }));
assert.equal(browserLogin.status, 303, "a new-tab form navigates straight to Zhihu authorization");
assert.equal(browserLogin.headers.get("referrer-policy"), "no-referrer");
const browserDestination = new URL(browserLogin.headers.get("location"));
assert.equal(browserDestination.origin + browserDestination.pathname, "https://openapi.zhihu.com/authorize");
assert.equal(browserLogin.cookies.get(oauth.stateCookie)?.value, browserDestination.searchParams.get("state"));

const previewClick = {
  referer: "https://xray-test.preview.aiworks.site/",
  "sec-fetch-mode": "navigate",
  "sec-fetch-dest": "document",
  "sec-fetch-user": "?1",
};
const previewRequest = (headers, query = "from=preview") => new NextRequest("http://0.0.0.0:9000/login?" + query, { headers });
const previewStart = await previewLogin.GET(previewRequest(previewClick));
assert.equal(previewStart.status, 303);
const previewDestination = new URL(previewStart.headers.get("location"));
assert.equal(previewDestination.origin + previewDestination.pathname, "https://openapi.zhihu.com/authorize");
assert.equal(previewDestination.searchParams.get("redirect_uri"), process.env.ZHIHU_OAUTH_REDIRECT_URI);
assert.equal(previewStart.cookies.get(oauth.stateCookie)?.value, previewDestination.searchParams.get("state"));
assert.equal(previewStart.headers.get("referrer-policy"), "no-referrer");
for (const headers of [{}, { ...previewClick, referer: "https://other.preview.aiworks.site/" },
  { ...previewClick, "sec-fetch-user": "" }, { ...previewClick, "sec-fetch-dest": "iframe" }]) {
  const fallback = await previewLogin.GET(previewRequest(headers, "from=preview&reauthorize=1"));
  assert.equal(fallback.headers.get("location"), "/login/manual?reauthorize=1");
  assert.equal(fallback.cookies.get(oauth.stateCookie), undefined);
}

async function login(user) {
  const start = await oauthLogin.POST(proxyPost("/api/auth/zhihu/login"));
  assert.equal(start.status, 303, "the registered public origin survives a proxy's internal request URL");
  const location = new URL(start.headers.get("location"));
  assert.equal(location.hostname, "openapi.zhihu.com");
  const state = location.searchParams.get("state");
  const cookie = start.cookies.get(oauth.stateCookie);
  assert.equal(cookie.value, state);
  assert.ok(start.headers.get("set-cookie").includes("HttpOnly"));
  assert.ok(start.headers.get("set-cookie").includes("Secure"));
  const callback = (stateValue) => new NextRequest(origin + "/api/auth/zhihu/callback?" + new URLSearchParams({ authorization_code: user, state: stateValue }), { headers: { cookie: oauth.stateCookie + "=" + state } });
  globalThis.__prismCookies = {};
  const before = providerCalls.length;
  await assert.rejects(() => oauth.finishAuthorization(callback("")), (error) => error.code === "OAUTH_STATE_INVALID");
  assert.equal(providerCalls.length, before);
  const finish = await oauth.finishAuthorization(callback(state));
  const id = finish.cookies.get(oauth.sessionCookie).value;
  sessionCookies.set(user, id);
  assert.match(id, /^[a-f0-9]{64}$/);
  assert.ok(!finish.headers.get("set-cookie").includes("test-token"));
  await assert.rejects(() => oauth.finishAuthorization(callback(state)), (error) => error.code === "OAUTH_EXPIRED");
  globalThis.__prismCookies = { [oauth.sessionCookie]: id };
  const session = await oauth.requireSession();
  assert.equal(session.user.id, user);
  assert.notEqual(session.id, id, "Redis must not retain a usable browser session cookie");
  const saved = await store.readStored("session:" + session.id);
  assert.ok(saved.accessToken.startsWith("v1."));
  assert.ok(!JSON.stringify([...redis]).includes("test-token-"), "OAuth tokens must be encrypted at rest");
  assert.ok(!JSON.stringify([...redis]).includes(id), "raw browser session cookies must not appear in Redis");
  const corrupt = { ...saved, user: { ...saved.user, id: "different-user" } };
  await store.writeStored("session:" + session.id, corrupt, 600);
  assert.equal(await oauth.readSession(), null, "authentication binds ciphertext to user and session");
  await store.writeStored("session:" + session.id, saved, 600);
  return session;
}

const alice = await login("A");
const bob = await login("B");
assert.notEqual(alice.id, bob.id);
const alreadySignedIn = await previewLogin.GET(previewRequest(previewClick));
assert.equal(alreadySignedIn.headers.get("location"), "/favorites");
assert.equal(alreadySignedIn.cookies.get(oauth.stateCookie), undefined);
const requestedReauth = await previewLogin.GET(previewRequest(previewClick, "from=preview&reauthorize=1"));
assert.equal(new URL(requestedReauth.headers.get("location")).hostname, "openapi.zhihu.com");
const aFolders = await favorites.listFolders(alice);
const bFolders = await favorites.listFolders(bob);
assert.deepEqual(aFolders, [{ id: "90071992547409931", title: "A folder", description: "" }]);
assert.equal(bFolders[0].title, "B folder");
assert.equal(oauth.parseZhihuJson('{"uid":969570047710216200,"text":"1234567890123456789"}').uid, "969570047710216200");
await assert.rejects(() => favorites.listItems(alice, "999", "0"), (error) => error.status === 404);
await assert.rejects(() => favorites.listItems(alice, aFolders[0].id, "1e3"), (error) => error.status === 400);
const aItems = await favorites.listItems(alice, aFolders[0].id, "0");
const bItems = await favorites.listItems(bob, bFolders[0].id, "0");
assert.equal(aItems.items[0].title, "A article");
assert.equal(bItems.items[0].title, "B article");
assert.equal(aItems.nextOffset, "20");
const article = await favorites.analyzeFavorite(alice, aFolders[0].id, "0", aItems.items[0].id);
assert.equal(article.sourceKind, "article");
assert.equal(article.sourceUrl, "https://zhuanlan.zhihu.com/p/12345");
assert.deepEqual(article.topDivergence, []);
assert.equal(await favorites.readFavoriteAnalysis(bob, article.questionId), null);
assert.equal((await favorites.readFavoriteAnalysis(alice, article.questionId)).title, "A article");
await favorites.analyzeFavorite(alice, aFolders[0].id, "0", aItems.items[0].id);
assert.equal(globalThis.__prismArticleCalls, 1, "repeated article request uses the stored result");
await assert.rejects(() => favorites.analyzeFavorite(alice, aFolders[0].id, "0", "invented"), (error) => error.status === 404);
const live = await import(fileUrl("lib/prism-live.mjs"));
const publicResult = await live.getOrAnalyzePrism("2098518930415473125", { knownTitle: baseFixture.title });
assert.equal(publicResult.sourceMode, "live");
assert.equal(publicResult.cards.length, 4);
const beforeRepeat = providerCalls.length;
assert.deepEqual(await live.getOrAnalyzePrism("2098518930415473125"), publicResult);
assert.equal(providerCalls.length, beforeRepeat, "repeat analysis uses cache");
globalThis.prismLiveState.results.clear();
assert.deepEqual(await live.readPrismAnalysis("2098518930415473125"), publicResult, "new instance reads shared cache");
assert.equal(await store.reserveDailyAnalysis(), true);
assert.equal(await store.reserveDailyAnalysis(), false);
assert.equal(favorites.safeContentUrl("https://attacker.invalid/p/1"), null);
assert.equal(favorites.safeContentUrl("https://zhuanlan.zhihu.com.evil.invalid/p/1"), null);
globalThis.__prismCookies = { [oauth.sessionCookie]: sessionCookies.get("A") };
aliceUpdated = true;
const collectionPath = "/api/zhihu/favorites";
const collectionPage = `${collectionPath}?folder=${aFolders[0].id}&offset=0`;
const beforeSync = providerCalls.length;
const denied = await favoritesRoute.POST(proxyPost(collectionPath, { origin: "https://other.invalid" }));
assert.equal(denied.status, 403);
assert.equal(providerCalls.length, beforeSync);
const cachedFolders = await favoritesRoute.GET(new NextRequest(origin + collectionPath));
assert.equal((await cachedFolders.json()).folders[0].title, "A folder");
const newFolders = await favoritesRoute.POST(proxyPost(collectionPath));
assert.equal((await newFolders.json()).folders[0].title, "A folder updated");
const newItems = await favoritesRoute.POST(proxyPost(collectionPage));
assert.equal((await newItems.json()).items[0].title, "A article updated");
assert.equal((await favorites.listItems(bob, bFolders[0].id, "0")).items[0].title, "B article");
const loggedOut = await oauthLogout.POST(proxyPost("/api/auth/zhihu/logout", browserHeaders));
assert.equal(loggedOut.status, 204, "browser logout completes without following a redirect inside fetch");
assert.equal(loggedOut.cookies.get(oauth.sessionCookie)?.maxAge, 0);
const legacyLogout = await oauth.logout(post("/api/auth/zhihu/logout"));
assert.equal(legacyLogout.headers.get("location"), "/favorites", "legacy logout stays on the browser's public host");
assert.equal(await oauth.readSession(), null);
assert.equal((await store.readStored("session:" + bob.id)).user.id, "B");
const expired = { ...bob, expiresAt: Date.now() - 1000 };
await store.writeStored("session:" + bob.id, expired, 600);
globalThis.__prismCookies = { [oauth.sessionCookie]: sessionCookies.get("B") };
assert.equal(await oauth.readSession(), null);
console.log("PASS: encrypted runtime App Key, OAuth state/replay/origin, HttpOnly session, Int64 IDs, two-user isolation, favorites pagination, private article analysis/cache, official HTTP transport, shared result cache, daily budget, logout and expiry.");
console.log("Uses simulated OAuth/data/Redis/model boundaries. Real HTTPS login still requires registered credentials.");
