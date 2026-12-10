// The B2 short cycle: Build it / Try it / Save it.
//
// One definition, used once per feature. Features 2 and 3 run on Day 3 and
// Feature 4 on Day 4, so the three cards are generated rather than hand-copied.
// Only the feature number varies — text, hints, example and fields are shared.

import { CapstoneCard } from "./types";

const GROUP = { group_code: "B2", group_title: "Build individual features" };

export function shortCycleCards(day: number, feature: number, blockNumber: number): CapstoneCard[] {
  const base = { ...GROUP, block_number: blockNumber, ai_mode: "human_directed_ai_execution" as const };
  const slug = (n: number) => `d${day}-b2-f${feature}-${n}`;
  const code = (n: number) => `B2-F${feature}.${n}`;

  return [
    {
      ...base,
      slug: slug(1),
      activity_code: code(1),
      title: `Build - Feature ${feature}: Build it`,
      description:
        "Pick the next feature from your Build plan and give Codex clear instructions from your feature spec: what you're building, why, what should happen, the rules, and how you'll check it. If the change could affect parts that already work, ask Codex for its plan first and check it before it starts. Then let Codex build it.",
      config: {
        ai_note: "you decide what to build and give the instructions. Codex does the technical work.",
        ai_optional: false,
        hints: [
          "Use the same five parts as in B2.2: feature, purpose, expected behaviour, rules, how I'll check it.",
          'If the change touches working features, ask "What\'s your plan?" before it starts.',
          "One feature at a time.",
        ],
        examples: [
          '"Feature: consumption calculation. Purpose: turn the inputs into litres of water. Expected behaviour: estimate the water for each activity and add them up. Rules: use 8 litres per minute for showers; don\'t change the input form. How I\'ll check: a 10-minute shower should give 80 litres."',
        ],
        submission: {
          instructions: "The feature you're building and your instructions to Codex (text).",
          fields: [
            { id: "feature", label: "The feature you're building", kind: "short_text", required: true },
            { id: "instructions", label: "Your instructions to Codex", kind: "long_text", required: true },
          ],
        },
        requires_approval: false,
        duration_min: 12,
        duration_estimated: true,
        capabilities: { primary: ["Agency"], secondary: ["Communication"] },
      },
    },
    {
      ...base,
      slug: slug(2),
      activity_code: code(2),
      title: `Build - Feature ${feature}: Try it`,
      description:
        "Write down what should happen, then try the feature in your app and write down what actually happened. If they don't match, tell Codex the exact problem, re-test after the fix, and check that the earlier features still work.",
      config: {
        ai_note: "you check it yourself first. AI only fixes the specific problem you describe.",
        ai_optional: false,
        hints: [
          "Write your expected result before you click.",
          'Describe the problem as "I tested ___, I expected ___, but got ___."',
          "After a fix, quickly re-check the features you already saved.",
        ],
        examples: [
          '"Expected: a 10-minute shower = 80 L. Actual: 800 L. Message to Codex: \'I tested the calculation with a 10-minute shower at 8 litres per minute. I expected 80 litres, but the app showed 800. Find out why, explain the likely cause in simple language, fix it and keep the other features working. Then tell me how to check the fix.\' Re-test: 80 L, and the input form still works."',
        ],
        submission: {
          instructions:
            "What you expected, what happened, and whether they matched. If you fixed something: the problem you described to AI and your re-test result.",
          fields: [
            { id: "expected", label: "What you expected", kind: "long_text", required: true },
            { id: "actual", label: "What happened, and whether they matched", kind: "long_text", required: true },
            // Only applies when something actually needed fixing.
            {
              id: "fix",
              label: "If you fixed something: the problem you described to AI and your re-test result",
              kind: "long_text",
              required: false,
            },
          ],
        },
        requires_approval: false,
        duration_min: 10,
        duration_estimated: true,
        capabilities: { primary: ["Verification"], secondary: ["Problem-solving"] },
      },
    },
    {
      ...base,
      slug: slug(3),
      activity_code: code(3),
      title: `Build - Feature ${feature}: Save it`,
      description:
        "Once the feature works, save a version to GitHub with a message that names the feature you added. Codex can run the commands.",
      config: {
        ai_note: "Codex runs the save commands. You decide when to save and write the message.",
        ai_optional: false,
        hints: [
          "Only save a feature you've checked.",
          "Name the feature and say it was verified.",
          "Your saves should read like a list of what your app can do.",
        ],
        examples: ['"Add consumption calculation (feature 2 verified)."'],
        submission: {
          instructions: "Your save message, and one sentence on what changed and what you checked.",
          fields: [
            { id: "save_message", label: "Your save message", kind: "short_text", required: true },
            {
              id: "what_changed",
              label: "What changed and what you checked",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 3,
        duration_estimated: true,
        capabilities: { primary: ["Judgment"], secondary: ["Communication"] },
      },
    },
  ];
}
