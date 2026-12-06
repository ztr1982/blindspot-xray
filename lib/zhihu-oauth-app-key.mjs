import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export const oauthAppKeyStorage = "vp:config:zhihu-oauth-app-key:v1";

/** @param {string} encoded */
function envelopeKey(encoded) {
  const key = Buffer.from(encoded, "base64url");
  if (key.length !== 32 || key.toString("base64url") !== encoded) {
    throw new Error("Invalid OAuth configuration encryption key");
  }
  return key;
}

/** @param {string} appId */
function associatedData(appId) {
  return Buffer.from(JSON.stringify(["viewpoint-prism", oauthAppKeyStorage, appId]));
}

/** @param {string} appId @param {string} appKey @param {string} encodedKey */
export function sealOAuthAppKey(appId, appKey, encodedKey) {
  if (!appId || !appKey || Buffer.byteLength(appKey) > 2048) {
    throw new Error("Invalid OAuth application credentials");
  }
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", envelopeKey(encodedKey), iv);
  cipher.setAAD(associatedData(appId));
  const encrypted = Buffer.concat([cipher.update(appKey, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join(".");
}

/** @param {string} appId @param {unknown} envelope @param {string} encodedKey */
export function openOAuthAppKey(appId, envelope, encodedKey) {
  if (typeof envelope !== "string" || !/^v1\.[\w-]{16}\.[\w-]{22}\.[\w-]{1,2731}$/.test(envelope)) return null;
  const [, iv, tag, ciphertext] = envelope.split(".");
  try {
    const decipher = createDecipheriv("aes-256-gcm", envelopeKey(encodedKey), Buffer.from(iv, "base64url"));
    decipher.setAAD(associatedData(appId));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64url")), decipher.final()]).toString("utf8") || null;
  } catch {
    return null;
  }
}
