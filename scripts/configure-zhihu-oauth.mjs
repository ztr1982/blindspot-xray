import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { oauthAppKeyStorage, openOAuthAppKey, sealOAuthAppKey } from "../lib/zhihu-oauth-app-key.mjs";

if (!process.argv.includes("--write")) {
  console.error("Usage: node scripts/configure-zhihu-oauth.mjs --write");
  process.exit(1);
}

try {
  const env = parseEnv(readFileSync(new URL("../.env.local", import.meta.url), "utf8"));
  const appId = env.ZHIHU_OAUTH_APP_ID?.trim();
  const appKey = env.ZHIHU_OAUTH_APP_KEY?.trim();
  const configKey = env.ZHIHU_OAUTH_CONFIG_KEY?.trim();
  if (!appId || !appKey || !configKey || !env.ZHIHU_OAUTH_REDIRECT_URI?.trim()) {
    throw new Error("Set the four ZHIHU_OAUTH_* values in .env.local before configuring the hosted app.");
  }
  const redirect = new URL(env.ZHIHU_OAUTH_REDIRECT_URI.trim());
  if (redirect.protocol !== "https:" || redirect.pathname !== "/api/auth/zhihu/callback" ||
      redirect.search || redirect.hash || redirect.username || redirect.password) {
    throw new Error("Set the exact registered public HTTPS callback in .env.local.");
  }
  const url = env.UPSTASH_REDIS_REST_URL?.trim();
  const token = env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) throw new Error("Set the Upstash REST URL and writable token in .env.local.");
  const redis = new URL(url);
  if (redis.protocol !== "https:" || !/\.(upstash\.io|upstash\.com)$/.test(redis.hostname) ||
      redis.username || redis.password || redis.port || redis.pathname !== "/" || redis.search || redis.hash) {
    throw new Error("The Redis endpoint must be an Upstash HTTPS REST URL.");
  }
  const sealed = sealOAuthAppKey(appId, appKey, configKey);
  async function command(parts) {
    const response = await fetch(redis, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(8000),
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify(parts),
    });
    if (!response.ok) throw new Error("Upstash rejected the configuration request.");
    const body = await response.json();
    if (body.error) throw new Error("Upstash could not update the configuration.");
    return body.result;
  }
  const current = await command(["GET", oauthAppKeyStorage]);
  if (current === null) {
    await command(["SET", oauthAppKeyStorage, sealed, "NX"]);
  }
  const stored = await command(["GET", oauthAppKeyStorage]);
  if (openOAuthAppKey(appId, stored, configKey) !== appKey) {
    throw new Error("The protected OAuth entry is different. Existing credentials were preserved.");
  }
  console.log("The encrypted OAuth configuration is stored and verified.");
} catch (error) {
  // Avoid passing upstream or parser errors that could include user configuration.
  const message = error instanceof Error ? error.message : "";
  console.error(/^(Set |The Redis endpoint |Upstash |The protected OAuth entry )/.test(message)
    ? message : "OAuth configuration could not be applied. Verify the local values and Redis connection.");
  process.exitCode = 1;
}
