/** Server generation and browser patience are coordinated; all values are total stage budgets. */
export const AI_DEADLINES = {
  inputFitServer: 2500,
  inputFitClient: 3000,
  checkupServer: 30000,
  checkupClient: 40000,
  conditionServer: 24000,
  customMoveServer: 18000,
  customMoveClient: 26000,
  liveStepServer: 20000,
  liveStepClient: 30000,
  intentServer: 22000,
  factBenchServer: 45000,
  planServer: 60000,
  askServer: 28000,
} as const;
