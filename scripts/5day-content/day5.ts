// Day 5 — Launch.
//
// Stage 6's L1 (Deploy the product) and L2 (Demonstrate and defend) from
// docs/bwai-activities-stages-4-6.md. The L2 cards prepare Demo Day; the
// defense itself happens live, without AI, and isn't submitted here.
//
// Duration and capabilities are instructor-only — never rendered for students.

import { DayContent } from "./types";

const L1 = { group_code: "L1", group_title: "Deploy the product", block_number: 1 };
const L2 = { group_code: "L2", group_title: "Demonstrate and defend", block_number: 2 };

// Every L2 preparation card is written by the student first, with AI allowed
// only to tighten the wording afterwards.
const L2_OPTIONAL_AI = { ai_mode: "ai_consultation" as const, ai_optional: true };

const day5: DayContent = {
  session_number: 5,
  title: "Launch",
  cards: [
    // ── L1 · Deploy the product ──────────────────────────────────────────
    {
      ...L1,
      slug: "d5-l1-1",
      activity_code: "L1.1",
      title: "Launch - Conduct a final readiness check",
      description:
        "Before anyone else sees your app, go through the release checklist and tick each item honestly. Fix anything that fails, or write it down as a known limitation.",
      ai_mode: "human_only",
      config: {
        ai_note: "you decide whether your app is ready to share.",
        ai_optional: false,
        hints: [
          "The checklist: essential features work; the main journey is complete; it's readable on desktop and mobile; inputs have clear labels; known limitations are written down; no private information, passwords or keys are visible; it's suitable for its intended audience.",
          "Check on a phone or a narrow browser window.",
          "Don't put your full name or contact details in the app.",
        ],
        examples: [
          '"All items checked. Known limitation: the water amounts are estimates based on typical flow rates, not real meter readings."',
        ],
        submission: {
          instructions: "Your release checklist with each item marked yes or no, plus any known limitations.",
          fields: [
            {
              id: "checklist",
              label: "Your release checklist with each item marked yes or no",
              kind: "long_text",
              required: true,
            },
            { id: "limitations", label: "Any known limitations", kind: "long_text", required: true },
          ],
        },
        requires_approval: false,
        duration_min: 5,
        duration_estimated: true,
        capabilities: { primary: ["Judgment"], secondary: ["Verification"] },
      },
    },
    {
      ...L1,
      slug: "d5-l1-2",
      activity_code: "L1.2",
      title: "Launch - Save the release version",
      description:
        "Save the exact version you're about to release to GitHub, with a clear release message. Codex can run the commands; you decide what gets released.",
      ai_mode: "human_directed_ai_execution",
      config: {
        ai_note: "Codex runs the save commands. You choose the version and write the message.",
        ai_optional: false,
        hints: [
          "Only save a version that passed your readiness check.",
          'Name it as a release, like "Release version 1".',
          "This is the version people will see, and the one you can go back to.",
        ],
        examples: ['"Release version 1: Every Drop Counts, tested and improved after user testing."'],
        submission: {
          instructions: "Your release save message.",
          fields: [
            { id: "save_message", label: "Your release save message", kind: "short_text", required: true },
          ],
        },
        requires_approval: false,
        duration_min: 3,
        duration_estimated: true,
        capabilities: { primary: ["Judgment"], secondary: ["Communication"] },
      },
    },
    {
      ...L1,
      slug: "d5-l1-3",
      activity_code: "L1.3",
      title: "Launch - Deploy the application",
      description:
        "Put your app online with Vercel so anyone can open it with a link. Codex can run the deployment steps. You don't need to memorise commands, but you should be able to explain the path: your computer, a saved version, GitHub, Vercel, and the live link.",
      ai_mode: "human_directed_ai_execution",
      config: {
        ai_note: "Codex runs the deployment. You direct it and check the result.",
        ai_optional: false,
        hints: [
          "Your computer is where you build; GitHub stores your saved versions; Vercel puts a version online.",
          "Ask Codex to explain each step in one sentence as it goes.",
          "A later update replaces the live version the same way.",
        ],
        examples: [
          '"My app goes from VS Code to a saved version, to GitHub, to Vercel, and then to a live link people can open. Deployment finished and gave me a vercel.app link."',
        ],
        submission: {
          instructions:
            "The deployment result (the message or screenshot showing it finished), and the path from your computer to the live link in your own words.",
          fields: [
            {
              id: "deployment_result",
              label: "The deployment result",
              kind: "text_or_file",
              required: true,
              accept: ["image"],
              placeholder: "Paste the message that says it finished...",
            },
            {
              id: "path",
              label: "The path from your computer to the live link, in your own words",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 7,
        duration_estimated: true,
        capabilities: { primary: ["Agency"], secondary: ["Communication"] },
      },
    },
    {
      ...L1,
      slug: "d5-l1-4",
      activity_code: "L1.4",
      title: "Launch - Verify the live application",
      description:
        "Deploying isn't the same as delivering. Open your live URL, ideally on another device or browser, and repeat a short end-to-end test: the page loads, the essential features work, the layout is usable, and it's the right version.",
      ai_mode: "human_only",
      config: {
        ai_note: "check the live app yourself.",
        ai_optional: false,
        hints: [
          "Use your full-journey test from T1.",
          "Try it on a phone if you can.",
          "Make sure your improvement from T2.5 is there, so you know it's the newest version.",
        ],
        examples: [
          '"Opened the link on my phone. The page loads, I entered a normal day, and it showed \'Estimated daily water use: 180 L\' with labelled bars. The newest version is live."',
        ],
        submission: {
          instructions: "Your live app URL (pasted) and the result of your end-to-end test on it.",
          fields: [
            {
              id: "live_url",
              label: "Your live app URL",
              kind: "url",
              required: true,
              placeholder: "https://my-app.vercel.app",
            },
            {
              id: "test_result",
              label: "The result of your end-to-end test on it",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 5,
        duration_estimated: true,
        capabilities: { primary: ["Verification"], secondary: ["Judgment"] },
      },
    },
    {
      ...L1,
      slug: "d5-l1-5",
      activity_code: "L1.5",
      title: "Launch - Update the personal project homepage",
      description:
        'Add your capstone to the personal homepage you made on Day 1, so it becomes your project portfolio. Include the app\'s name, one line on what it does and who it helps, and a "Try my app" link to your live URL. Work on it with Codex, then deploy the updated homepage.',
      ai_mode: "human_ai_collaboration",
      config: {
        ai_note: "you decide what to say about your project. Codex helps lay it out and update the page.",
        ai_optional: false,
        hints: [
          "One clear line on who it helps beats a long paragraph.",
          'Check the "Try my app" link opens your live app.',
          "No full name, address or contact details.",
        ],
        examples: [
          '"Featured capstone: Every Drop Counts. Helping households understand their daily water use. Designed, built, tested and improved during Build with AI. [Try my app]"',
        ],
        submission: {
          instructions: "Your homepage URL, and the line you wrote about your project.",
          fields: [
            {
              id: "homepage_url",
              label: "Your homepage URL",
              kind: "url",
              required: true,
              placeholder: "https://my-homepage.vercel.app",
            },
            {
              id: "project_line",
              label: "The line you wrote about your project",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 5,
        duration_estimated: true,
        capabilities: { primary: ["Agency"], secondary: ["Communication"] },
      },
    },

    // ── L2 · Demonstrate and defend ──────────────────────────────────────
    {
      ...L2,
      slug: "d5-l2-1",
      activity_code: "L2.1",
      title: "Launch - Explain the problem and intended user",
      ai_mode: L2_OPTIONAL_AI.ai_mode,
      description:
        "Prepare the first 30 seconds of your presentation: who you wanted to help, and what problem they had. Use your Problem brief, but say it in your own words.",
      config: {
        ai_note: "write it yourself first. AI can help you make it shorter or clearer, but the words should be yours.",
        ai_optional: L2_OPTIONAL_AI.ai_optional,
        hints: [
          "Start with the user, not the app.",
          "Two or three sentences is enough.",
          "Say it out loud once and time it.",
        ],
        examples: [
          '"Families often don\'t know how much water their daily activities use, so they can\'t tell what to change."',
        ],
        submission: {
          instructions: "Your problem explanation, in two or three sentences.",
          fields: [
            {
              id: "problem_explanation",
              label: "Your problem explanation",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 3,
        duration_estimated: true,
        capabilities: { primary: ["Communication"], secondary: ["Critical thinking"] },
      },
    },
    {
      ...L2,
      slug: "d5-l2-2",
      activity_code: "L2.2",
      title: "Launch - Demonstrate the solution",
      ai_mode: L2_OPTIONAL_AI.ai_mode,
      description:
        "Plan the 90-second live demo: show how someone uses your working app from start to result, using your live URL. Choose the example values you'll enter, and decide what you'll point out on the screen.",
      config: {
        ai_note: "plan the demo yourself. AI can suggest how to make it flow better.",
        ai_optional: L2_OPTIONAL_AI.ai_optional,
        hints: [
          "Follow your user journey from D2.2.",
          "Use realistic example values you've already tested.",
          "Practise once on the live URL so there are no surprises.",
        ],
        examples: [
          '"An interactive app that estimates household water use and shows a breakdown. Demo: open the link, enter a 10-minute shower, 2 laundry loads and 5 flushes, click Calculate, point to \'Estimated daily water use: 180 L\' and the shower bar."',
        ],
        submission: {
          instructions: "Your demo steps in order, including the example values you'll enter.",
          fields: [
            {
              id: "demo_steps",
              label: "Your demo steps in order, including the example values",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 5,
        duration_estimated: true,
        capabilities: { primary: ["Communication"], secondary: ["Agency"] },
      },
    },
    {
      ...L2,
      slug: "d5-l2-3",
      activity_code: "L2.3",
      title: "Launch - Explain a significant design decision",
      ai_mode: L2_OPTIONAL_AI.ai_mode,
      description:
        "Pick one important decision you made, about the design or a feature, and explain why you made it. Your earlier cards, like D1.3 or PL1.3, are a good place to look.",
      config: {
        ai_note: "the decision and the reason must be yours. AI can help you say it clearly.",
        ai_optional: L2_OPTIONAL_AI.ai_optional,
        hints: [
          'Use the frame "I decided to ___ because ___."',
          "Choose a decision where you picked between real options.",
          "Mention what you gave up, if anything.",
        ],
        examples: [
          '"I chose to build a calculator instead of a history tracker, because users get useful information right away without entering data every day."',
        ],
        submission: {
          instructions: "One significant decision and your reason, in one to three sentences.",
          fields: [
            { id: "decision", label: "One significant decision and your reason", kind: "long_text", required: true },
          ],
        },
        requires_approval: false,
        duration_min: 4,
        duration_estimated: true,
        capabilities: { primary: ["Judgment", "Agency"], secondary: ["Communication"] },
      },
    },
    {
      ...L2,
      slug: "d5-l2-4",
      activity_code: "L2.4",
      title: "Launch - Describe the role of AI",
      ai_mode: L2_OPTIONAL_AI.ai_mode,
      description: "Explain who did what: what you decided and checked, and what AI did. Be honest and specific.",
      config: {
        ai_note: "write it from your own memory of the project first.",
        ai_optional: L2_OPTIONAL_AI.ai_optional,
        hints: [
          "Name something AI did, such as writing the calculation code.",
          "Name something you did, such as defining the expected behaviour or checking results.",
          "Mention one time you had to correct or reject AI's work.",
        ],
        examples: [
          '"I directed AI to build the input form and the calculation. I defined what they should do and checked the results. When the calculation showed 800 litres instead of 80, I found the problem and had AI fix it."',
        ],
        submission: {
          instructions: "Two or three sentences on what you did and what AI did.",
          fields: [{ id: "roles", label: "What you did and what AI did", kind: "long_text", required: true }],
        },
        requires_approval: false,
        duration_min: 4,
        duration_estimated: true,
        capabilities: { primary: ["Communication"], secondary: ["Judgment"] },
      },
    },
    {
      ...L2,
      slug: "d5-l2-5",
      activity_code: "L2.5",
      title: "Launch - Explain a challenge and improvement",
      ai_mode: L2_OPTIONAL_AI.ai_mode,
      description:
        "Prepare the 30-second improvement story: what someone struggled with during user testing (or another real challenge), what you changed, and how you checked it worked. Use your before and after screenshots from T2.5.",
      config: {
        ai_note: "the story is yours. AI can help you tighten it.",
        ai_optional: L2_OPTIONAL_AI.ai_optional,
        hints: [
          "Problem, change, check: three short parts.",
          "Show the before and after if you can.",
          "Say what you learned from it.",
        ],
        examples: [
          '"During user testing, someone couldn\'t tell what the numbers meant. I had AI add units and labels, then tested the new design. The result now reads \'180 L\' with labelled bars."',
        ],
        submission: {
          instructions: "Your challenge and improvement story, in two to four sentences.",
          fields: [
            { id: "story", label: "Your challenge and improvement story", kind: "long_text", required: true },
          ],
        },
        requires_approval: false,
        duration_min: 4,
        duration_estimated: true,
        capabilities: { primary: ["Problem-solving"], secondary: ["Communication"] },
      },
    },
    {
      ...L2,
      slug: "d5-l2-6",
      activity_code: "L2.6",
      title: "Launch - Reflect on learning and future opportunities",
      ai_mode: L2_OPTIONAL_AI.ai_mode,
      description:
        "Answer five short reflection questions on your own first: What are you most proud of? What was your biggest challenge? How did AI help you? What did you need to check or correct? What would you improve next?",
      config: {
        ai_note:
          "answer on your own first. Afterwards, AI may help you organise your thoughts, but it must not write your experience for you.",
        ai_optional: L2_OPTIONAL_AI.ai_optional,
        hints: [
          "Be specific: name a feature, a bug or a moment.",
          "One or two sentences per question is enough.",
          '"What would you improve next?" can be a feature from your Could have list.',
        ],
        examples: [
          '"Proud: the calculation works and the results are easy to understand. Challenge: the 800-litre bug. AI helped: writing code I couldn\'t write myself. Checked: every calculation against my own maths. Next: a weekly history."',
        ],
        submission: {
          instructions: "Your answers to the five reflection questions.",
          fields: [
            {
              id: "reflection",
              label: "Your answers to the five reflection questions",
              kind: "long_text",
              required: true,
            },
          ],
        },
        thinking: {
          question: "What did you write before using AI, and what changed after?",
          fields: [
            {
              id: "thinking_first_answers",
              label: 'Your first answers (or "no AI used")',
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 5,
        duration_estimated: true,
        capabilities: { primary: ["Metacognition"], secondary: ["Judgment"] },
      },
    },
  ],
};

export default day5;
