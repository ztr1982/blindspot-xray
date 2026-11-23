import { LiveXRaySandbox } from "@/components/xray/LiveXRaySandbox";

export default function XRaySearchPage({
  searchParams,
}: {
  searchParams: { q?: string | string[]; fresh?: string | string[] };
}) {
  const query = typeof searchParams.q === "string" ? searchParams.q : "";
  const fresh = searchParams.fresh === "1";
  return (
    <LiveXRaySandbox
      key={`${query}:${fresh ? "1" : "0"}`}
      query={query}
      fresh={fresh}
    />
  );
}
