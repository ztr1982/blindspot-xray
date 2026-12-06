/** Fast structured extraction; preserve other OpenAI-compatible providers' contracts. */
export function structuredModelOptions(baseUrl: string, model: string): {
  thinking?: { type: "disabled" };
} {
  try {
    const url = new URL(baseUrl);
    if (url.protocol === "https:" && url.hostname === "api.deepseek.com" && !url.port &&
        !url.username && !url.password && ["", "/v1"].includes(url.pathname.replace(/\/chat\/completions\/?$/, "").replace(/\/+$/, "")) &&
        ["deepseek-flash", "deepseek-v4-pro"].includes(model.trim())) {
      // https://api-docs.deepseek.com/guides/thinking_mode/ : enabled/high is the default.
      return { thinking: { type: "disabled" } };
    }
  } catch { /* Existing request validation handles an invalid provider URL. */ }
  return {};
}
