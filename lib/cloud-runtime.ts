/** Production, including self-hosted Next.js, must not use a workstation CLI or process-local quotas. */
export function isHostedRuntime(): boolean {
  return process.env.NODE_ENV === "production" || process.env.DEPLOYMENT_TARGET === "cloud" ||
    ["VERCEL", "AWS_LAMBDA_FUNCTION_NAME", "K_SERVICE", "TCB_ENV", "SCF_FUNCTIONNAME",
      "RENDER", "RAILWAY_ENVIRONMENT", "WEBSITE_INSTANCE_ID", "NETLIFY", "CF_PAGES"]
      .some((key) => Boolean(process.env[key]));
}
