export type CheckpointConfig = {
  show: { prompt: string; options: string[]; require_screenshot?: boolean; xp: number };
  explain: { questions: string[]; xp_each: number };
  change: { tasks: string[]; xp: number; task_label?: string };
  allow_extra_changes?: boolean;
};

export type CheckpointProofData = {
  show?: { result?: string };
  explain?: { answers?: string[] };
  change?: { task?: string; plan?: string; result?: string; tested?: string };
  extra_changes?: string;
};

// Each part earns its own XP only when it's actually complete. Explain is
// scored per-question (partial credit for answering some but not all), Show
// and Change are each a single flat amount. extra_changes is explicitly
// unscored — it's never referenced here, by design.
export function calcCheckpointXP(
  proofData: CheckpointProofData,
  config: CheckpointConfig,
  screenshotUrl: string | null
): number {
  let total = 0;

  const show = proofData.show;
  const showComplete = !!show?.result && (config.show.require_screenshot === false || !!screenshotUrl);
  if (showComplete) total += config.show.xp;

  const answers = proofData.explain?.answers ?? [];
  const answeredCount = (config.explain.questions ?? []).filter((_, i) => !!answers[i]?.trim()).length;
  total += answeredCount * config.explain.xp_each;

  const change = proofData.change;
  const changeComplete = !!change?.task && !!change?.plan?.trim() && !!change?.result && !!change?.tested?.trim();
  if (changeComplete) total += config.change.xp;

  return total;
}
