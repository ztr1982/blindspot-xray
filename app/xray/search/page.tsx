import { LiveXRaySandbox } from "@/components/xray/LiveXRaySandbox";

export default async function XRaySearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; fresh?: string | string[] }>;
}) {
  const parameters = await searchParams;
  const query = typeof parameters.q === "string" ? parameters.q : "";
  const fresh = parameters.fresh === "1";
  return (
    <LiveXRaySandbox
      key={`${query}:${fresh ? "1" : "0"}`}
      query={query}
      fresh={fresh}
    />
  );
}
