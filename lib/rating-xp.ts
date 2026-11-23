// Which (proof_type, part) combinations carry rating-dependent XP, and how
// much. Only build_log's "explain" part has one today — checkpoint (and
// every other part) always resolves to 0, by construction, so "checkpoint
// ratings don't change XP" can't silently stop being true as new proof types
// get added.
export function resolveRatingXP(
  proofType: string,
  part: string,
  level: string | null,
  proofConfig: Record<string, unknown>
): number {
  if (proofType !== "build_log" || part !== "explain" || !level) return 0;
  const explainConfig = proofConfig.explain as { rating_xp?: Record<string, number> } | undefined;
  const map = explainConfig?.rating_xp;
  return map?.[level] ?? 0;
}
