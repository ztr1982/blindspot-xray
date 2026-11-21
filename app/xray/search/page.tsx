import { LiveXRaySandbox } from "@/components/xray/LiveXRaySandbox";

export default function XRaySearchPage({
  searchParams,
}: {
  searchParams: { q?: string | string[] };
}) {
  const query = typeof searchParams.q === "string" ? searchParams.q : "";
  return <LiveXRaySandbox key={query} query={query} />;
}
