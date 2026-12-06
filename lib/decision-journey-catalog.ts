import { createHash } from "node:crypto";
import { JOURNEY_SOURCE_CATALOG } from "@/components/pre-mortem/journey-content";
import type { SourceCatalog, SourceCatalogEntry } from "@/components/pre-mortem/journey-schema";
import { readStored, writeStored } from "./prism-store";
import { policyError, ServerPolicyError } from "./xray-server-policy";

function catalogKey(decision: string): string {
  return "journey-trusted-v1:" + createHash("sha256").update(decision.trim().replace(/\s+/g, " ")).digest("hex");
}

/** Called only with official server-side collection results, never request bodies. */
export async function rememberJourneyCatalog(decision: string, catalog: SourceCatalog) {
  if (!Object.keys(catalog).length) return;
  try {
    const previous = await readStored<SourceCatalog>(catalogKey(decision));
    // Retain previous verified IDs for an in-progress run after another run refreshes.
    const merged = Object.assign(Object.create(null), previous ?? {}, catalog);
    const entries = Object.entries(merged).slice(-300);
    await writeStored(catalogKey(decision), Object.fromEntries(entries), 86400);
  } catch (error) { throw policyError(error); }
}

/** The existing client payload selects IDs; its quotes and metadata are never evidence. */
export async function resolveJourneyCatalog(decision: string, raw: unknown): Promise<SourceCatalog> {
  // Existing flagship clients omit sourceCatalog and use the shipped, verified catalog.
  if (raw === undefined || raw === null) return JOURNEY_SOURCE_CATALOG;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw invalidCatalog();
  const ids = Object.keys(raw);
  if (!ids.length || ids.length > 40) throw invalidCatalog();
  let saved: SourceCatalog | null;
  try { saved = await readStored<SourceCatalog>(catalogKey(decision)); }
  catch (error) { throw policyError(error); }
  const trusted = Object.assign(Object.create(null), JOURNEY_SOURCE_CATALOG, saved ?? {});
  const selected: Record<string, SourceCatalogEntry> = Object.create(null);
  for (const id of ids) {
    if (!Object.hasOwn(trusted, id)) throw invalidCatalog();
    // Match the existing client step payload limits without trusting its content.
    selected[id] = { ...trusted[id], summary: trusted[id].summary.slice(0, 650), comments: [] };
  }
  return selected;
}

function invalidCatalog() {
  return new ServerPolicyError("SOURCE_CATALOG_UNAVAILABLE", 422,
    "当前资料暂不可核验，请重新整理这道题后再继续。 / Verified sources are unavailable; please reload this decision.");
}
