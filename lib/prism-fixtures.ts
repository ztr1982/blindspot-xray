import careerSwitch from "@/data/fixtures/career-switch.json";
import cityChoice from "@/data/fixtures/city-choice.json";
import kaoyan from "@/data/fixtures/kaoyan.json";
import type { PrismResult } from "@/components/prism-constants";

const fixtures: { zhihuQuestionId: string; result: PrismResult }[] = [
  { zhihuQuestionId: "2098518930415473125", result: kaoyan as PrismResult },
  { zhihuQuestionId: "635952436", result: careerSwitch as PrismResult },
  { zhihuQuestionId: "2044846229343954310", result: cityChoice as PrismResult },
];

export const PRISM_CASES = fixtures.map(({ result }) => result);

const FIXTURE_ALIASES: Readonly<Record<string, string>> = {
  kaoyan_2026: "example_kaoyan",
  city_tier_2026: "example_city_choice",
  ai_coding_2026: "example_career_switch",
};

export function findPrismFixture(id: string) {
  const mappedId = FIXTURE_ALIASES[id] ?? id;
  return (
    fixtures.find(
      ({ zhihuQuestionId, result }) =>
        id === zhihuQuestionId ||
        id === result.questionId ||
        mappedId === result.questionId,
    ) ?? null
  );
}
