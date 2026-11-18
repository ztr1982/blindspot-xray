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

export function findPrismFixture(id: string) {
  return fixtures.find(({ zhihuQuestionId, result }) => id === zhihuQuestionId || id === result.questionId) ?? null;
}
