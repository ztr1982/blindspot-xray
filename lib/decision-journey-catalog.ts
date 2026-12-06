import { createHash } from "node:crypto";
import { classifyDecisionForCheckup } from "@/components/pre-mortem/checkup-classify";
import { FLAGSHIP_JOURNEY_DEFINITIONS, JOURNEY_SOURCE_CATALOG } from "@/components/pre-mortem/journey-content";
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

/** Restrict legacy fixture sources to the recognized flagship, never the global fixture pool. */
export function flagshipCatalogForDecision(decision: string): SourceCatalog {
  const id = classifyDecisionForCheckup(decision).flagshipId;
  const definition = id ? FLAGSHIP_JOURNEY_DEFINITIONS[id] : undefined;
  if (!definition) return {};
  const ids = new Set<string>();
  for (const station of definition.stations) {
    station.evidence.forEach(ref => ids.add(ref.sourceId));
    station.options.forEach(option => ids.add(option.sourceId));
    station.branches?.forEach(branch => branch.support.forEach(ref => ids.add(ref.sourceId)));
  }
  return Object.fromEntries([...ids].filter(id => Object.hasOwn(JOURNEY_SOURCE_CATALOG, id)).map(id => [id, JOURNEY_SOURCE_CATALOG[id]]));
}

/** Client payloads select IDs; all text and metadata still come from the server's current topic. */
export async function resolveJourneyCatalog(decision: string, raw: unknown): Promise<SourceCatalog> {
  if (raw !== undefined && raw !== null && (!raw || typeof raw !== "object" || Array.isArray(raw))) throw invalidCatalog();
  const ids = raw ? Object.keys(raw) : null;
  if (ids && ids.length > 40) throw invalidCatalog();
  let saved: SourceCatalog | null;
  try { saved = await readStored<SourceCatalog>(catalogKey(decision)); }
  catch (error) { throw policyError(error); }
  const trusted = Object.assign(Object.create(null), flagshipCatalogForDecision(decision), saved ?? {});
  if (!ids || !ids.length) return Object.fromEntries(Object.entries(trusted).slice(-40)) as SourceCatalog;
  const selected: Record<string, SourceCatalogEntry> = Object.create(null);
  for (const id of ids) {
    if (!Object.hasOwn(trusted, id)) throw invalidCatalog();
    selected[id] = { ...trusted[id], summary: trusted[id].summary.slice(0, 650), comments: [] };
  }
  return selected;
}

function invalidCatalog() {
  return new ServerPolicyError("SOURCE_CATALOG_UNAVAILABLE", 422,
    "当前资料暂不可核验，请重新整理这道题后再继续。 / Verified sources are unavailable; please reload this decision.");
}
