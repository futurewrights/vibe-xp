// Day 3 — Build.
//
// Stage 4's B1 (Initialize the project) and B2 (Build individual features)
// from docs/bwai-activities-stages-4-6.md: Feature 1's full seven-card cycle,
// then the short cycle for Features 2 and 3.
//
// Duration and capabilities are instructor-only — never rendered for students.

import { DayContent } from "./types";
import { shortCycleCards } from "./short-cycle";

const B1 = { group_code: "B1", group_title: "Initialize the project", block_number: 1 };
const B2 = { group_code: "B2", group_title: "Build individual features", block_number: 2 };

const day3: DayContent = {
  session_number: 3,
  title: "Build",
  cards: [
    // ── B1 · Initialize the project ──────────────────────────────────────
    {
      ...B1,
      slug: "d3-b1-1",
      activity_code: "B1.1",
      title: "Build - Set up the development environment",
      description:
        "Get to know your workspace before you build. Your laptop is already set up and your project folder exists from PL1.5, so ask Codex to connect that folder to GitHub, and ask it to explain what each command does. Then explain in your own words what each part of your workspace is for.",
      ai_mode: "human_directed_ai_execution",
      config: {
        ai_note: "Codex runs the setup commands. You decide what to run and make sure you understand what each one does.",
        ai_optional: false,
        hints: [
          "HTML is the structure and content, CSS is how it looks, and JavaScript is how it behaves.",
          "You've used most of these tools on Day 1, so start from what you remember.",
          'Ask Codex: "Explain what that command just did in one simple sentence."',
        ],
        examples: [
          '"Project folder: where my app\'s files live. HTML: the input boxes and text. CSS: the colours and layout. JavaScript: the water calculation. VS Code: where I build the app. Browser: where the app runs. Terminal: where commands run. GitHub: saves versions of my project. Codex: turns my instructions into changes."',
        ],
        submission: {
          instructions:
            "One line each on what these are for: project folder, HTML, CSS, JavaScript, VS Code, browser, terminal, GitHub and Codex.",
          fields: [
            {
              id: "workspace_parts",
              label:
                "One line each: project folder, HTML, CSS, JavaScript, VS Code, browser, terminal, GitHub, Codex",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 10,
        duration_estimated: true,
        capabilities: { primary: ["Communication"], secondary: ["Agency"] },
      },
    },
    {
      ...B1,
      slug: "d3-b1-2",
      activity_code: "B1.2",
      title: "Build - Establish AI project context",
      description:
        "Give Codex the full picture of your project. Check that your approved project instructions (AGENTS.md from PL1.5) are in your project folder. They already contain your problem brief, solution design and build plan, so you don't need to retype anything. Then ask Codex to sum up the project and check that it understood correctly.",
      ai_mode: "human_directed_ai_execution",
      config: {
        ai_note:
          "Codex reads and uses the project instructions. You review its summary and fix the instructions if it got anything wrong.",
        ai_optional: false,
        hints: [
          "Codex reads AGENTS.md every time, so you don't have to repeat your goal in every message.",
          'Ask Codex: "Read AGENTS.md and tell me in three sentences what we\'re building and which rules you\'ll follow."',
          "If the summary is wrong, fix the file, not just your next message.",
        ],
        examples: [
          "\"Codex: 'We're building Every Drop Counts, a browser app that estimates a household's daily water use. I'll build one feature at a time, starting with the input form, and I won't add features you didn't ask for.' This matches my plan.\"",
        ],
        submission: {
          instructions:
            "Codex's summary of your project (pasted text), and whether it matches your plan. If it didn't, say what you fixed in the instructions.",
          fields: [
            {
              id: "codex_summary",
              label: "Codex's summary of your project",
              kind: "long_text",
              required: true,
              placeholder: "Paste Codex's summary here...",
            },
            {
              id: "matches_plan",
              label: "Whether it matches your plan, and what you fixed if not",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 5,
        duration_estimated: true,
        capabilities: { primary: ["Judgment"], secondary: ["Communication"] },
      },
    },
    {
      ...B1,
      slug: "d3-b1-3",
      activity_code: "B1.3",
      title: "Build - Create the application foundation",
      description:
        "Ask Codex to create the basic structure of your app: the files and the main page layout from your screen design. Don't build any features yet. Ask Codex to explain the files it creates and how to open the app in your browser.",
      ai_mode: "human_directed_ai_execution",
      config: {
        ai_note: "you tell Codex exactly what to create and what not to create. Codex does the technical work.",
        ai_optional: false,
        hints: [
          "Say clearly what NOT to build yet, or AI will try to build everything at once.",
          "Mention your screen design, so the layout matches it.",
          "The foundation comes first so every later feature has a stable place to go.",
        ],
        examples: [
          '"Using my project instructions and AGENTS.md, start my Every Drop Counts browser app. Create the basic HTML, CSS and JavaScript files. Follow my screen design and set up the main page layout. Don\'t build the water calculation or any other features yet. Explain what each file is for and how I can open the app in my browser."',
        ],
        submission: {
          instructions: "The instructions you gave Codex (text).",
          fields: [
            { id: "instructions", label: "The instructions you gave Codex", kind: "long_text", required: true },
          ],
        },
        thinking: {
          question: "What did Codex create, and what is each file for?",
          fields: [
            {
              id: "thinking_files",
              label: "One line per file, in your own words",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 10,
        duration_estimated: true,
        capabilities: { primary: ["Agency"], secondary: ["Communication"] },
      },
    },
    {
      ...B1,
      slug: "d3-b1-4",
      activity_code: "B1.4",
      title: "Build - Verify the initial application",
      description:
        "Open your app in the browser and check it yourself: does it open, does the basic layout appear, and are the files there? When it works, save the first version of your project to GitHub (Codex can run the save command for you).",
      ai_mode: "human_only",
      config: {
        ai_note: "you do the checking. Codex only runs the save command once you've checked.",
        ai_optional: false,
        hints: [
          "Compare the page with your screen sketch: is everything in roughly the right place?",
          "A blank page is a problem to fix now, before any features.",
          'Name your first save clearly, for example "Start project: app foundation".',
        ],
        examples: [
          '"The page opens with the title, three empty boxes and a Calculate button that does nothing yet, just like my sketch. Saved as \'Start project: app foundation\'."',
        ],
        submission: {
          instructions: "A screenshot of your app open in the browser, and the name of your first saved version.",
          fields: [
            {
              id: "screenshot",
              label: "A screenshot of your app open in the browser",
              kind: "file",
              required: true,
              accept: ["image"],
            },
            { id: "save_name", label: "The name of your first saved version", kind: "short_text", required: true },
          ],
        },
        requires_approval: false,
        duration_min: 5,
        duration_estimated: true,
        capabilities: { primary: ["Verification"], secondary: ["Agency"] },
      },
    },

    // ── B2 · Feature 1's full cycle ──────────────────────────────────────
    {
      ...B2,
      slug: "d3-b2-1",
      activity_code: "B2.1",
      title: "Build - Select the next feature",
      description:
        "Open your Build plan and pick the next feature to build. Normally that's the next one in your build order. You can change the order, but only for a good reason.",
      ai_mode: "human_only",
      config: {
        ai_note: "you decide what to build next.",
        ai_optional: false,
        hints: [
          "Follow your build order unless something is blocking you.",
          "Your first feature is usually the one the others depend on.",
          "If you change the order, be ready to explain why.",
        ],
        examples: [
          '"Next feature: water-use input form. It\'s first in my plan because the calculation needs the inputs."',
        ],
        submission: {
          instructions: "The feature you picked, and why, if it isn't the next one in your plan.",
          fields: [
            { id: "feature", label: "The feature you picked", kind: "short_text", required: true },
            // Only needed when the student departs from their build order.
            {
              id: "why",
              label: "Why, if it isn't the next one in your plan",
              kind: "long_text",
              required: false,
            },
          ],
        },
        requires_approval: false,
        duration_min: 3,
        duration_estimated: true,
        capabilities: { primary: ["Agency"], secondary: ["Judgment"] },
      },
    },
    {
      ...B2,
      slug: "d3-b2-2",
      activity_code: "B2.2",
      title: "Build - Define implementation instructions",
      description:
        'Write clear instructions for Codex using your feature spec from PL1.2. Say what you\'re building, why it\'s needed, what should happen, which rules AI must follow, and how you\'ll check it works. Say what it should do, not just "make it nice". Codex already has your project instructions, so focus on this feature.',
      ai_mode: "ai_consultation",
      config: {
        ai_note:
          "write the instructions yourself. You can ask AI to help make them clearer, but you approve the final version.",
        ai_optional: true,
        hints: [
          "Use five parts: feature, purpose, expected behaviour, rules, how I'll check it.",
          '"Build a nice water calculator" makes AI guess everything; say exactly what you want.',
          'Add rules like "don\'t change anything else" and "don\'t build the next feature yet".',
        ],
        examples: [
          '"Feature: water-use input form. Purpose: let users enter their daily water activities. Expected behaviour: input fields for shower duration, laundry loads and toilet flushes, with clear labels. Rules: don\'t allow negative values; don\'t add the calculation yet; keep the existing layout. How I\'ll check: I can type a value in each field, and negative numbers are rejected."',
        ],
        submission: {
          instructions: "Your approved instructions (text).",
          fields: [
            { id: "instructions", label: "Your approved instructions", kind: "long_text", required: true },
          ],
        },
        thinking: {
          question: "What did your instructions look like before any AI help, and what changed?",
          fields: [
            {
              id: "thinking_first_version",
              label: 'Your first version and what you changed (or "no AI used")',
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 7,
        duration_estimated: true,
        capabilities: { primary: ["Communication"], secondary: ["Judgment"] },
      },
    },
    {
      ...B2,
      slug: "d3-b2-3",
      activity_code: "B2.3",
      title: "Build - Review AI's proposed approach",
      description:
        "Before Codex changes anything, ask it to explain its plan in simple steps. For bigger or riskier changes, use its planning mode. Read the plan and check: does it build what I asked? Is it adding anything I didn't ask for? Could it break something that already works? Then approve it or ask for changes. You don't need to understand every technical detail.",
      ai_mode: "human_ai_collaboration",
      config: {
        ai_note: "AI suggests how to build it. You review the plan and decide.",
        ai_optional: false,
        hints: [
          'Ask Codex: "Before changing anything, tell me your plan in simple steps."',
          "Look for anything extra, such as a new feature or a style change you didn't ask for.",
          "For a small, simple feature, a short plan is enough.",
        ],
        examples: [
          '"Codex\'s plan: 1. Add three number fields to index.html. 2. Style the form in style.css. 3. Add input checks in script.js. 4. Keep the existing page layout. My decision: approved. It only adds what I asked for and keeps the layout."',
        ],
        submission: {
          instructions:
            "Codex's plan (pasted text or screenshot) and your decision: approved, or what you asked it to change and why.",
          fields: [
            {
              id: "codex_plan",
              label: "Codex's plan",
              kind: "text_or_file",
              required: true,
              accept: ["image"],
              placeholder: "Paste Codex's plan here...",
            },
            {
              id: "decision",
              label: "Your decision: approved, or what you asked it to change and why",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 5,
        duration_estimated: true,
        capabilities: { primary: ["Judgment"], secondary: ["Critical thinking"] },
      },
    },
    {
      ...B2,
      slug: "d3-b2-4",
      activity_code: "B2.4",
      title: "Build - Implement the feature with AI",
      description:
        "Tell Codex to go ahead with the approved plan. Watch what it changes. When it's done, ask which files it changed and why, and ask about anything you don't understand.",
      ai_mode: "human_directed_ai_execution",
      config: {
        ai_note: "Codex does the technical work. You give the go-ahead and stay in charge of what gets changed.",
        ai_optional: false,
        hints: [
          "One feature at a time.",
          "If Codex starts doing more than the plan, stop it.",
          'Ask: "Which files did you change, and what does each change do, in simple words?"',
        ],
        examples: [
          '"Go ahead with the plan. When you\'re done, tell me which files you changed and what each change does, in simple words."',
        ],
        submission: {
          instructions: "Your go-ahead instruction and Codex's summary of what it changed (pasted text).",
          fields: [
            { id: "go_ahead", label: "Your go-ahead instruction", kind: "long_text", required: true },
            {
              id: "codex_changes",
              label: "Codex's summary of what it changed",
              kind: "long_text",
              required: true,
              placeholder: "Paste Codex's summary here...",
            },
          ],
        },
        thinking: {
          question: "Did you make any important decision or change direction while Codex was working?",
          fields: [
            {
              id: "thinking_decision",
              label: 'One decision and your reason (or "none")',
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 10,
        duration_estimated: true,
        capabilities: { primary: ["Agency"], secondary: ["Problem-solving"] },
      },
    },
    {
      ...B2,
      slug: "d3-b2-5",
      activity_code: "B2.5",
      title: "Build - Inspect and verify the feature",
      description:
        "A feature isn't finished just because AI says it is. Before you test, write down what should happen, using the check from your feature spec. Then open the app, try the feature, and write down what actually happened. Compare the two.",
      ai_mode: "human_only",
      config: {
        ai_note: "check it yourself, with no AI.",
        ai_optional: false,
        hints: [
          "Write your expected result before you click anything.",
          "Try one normal value and one wrong value, like a negative number.",
          "Look at the screen, not the code.",
        ],
        examples: [
          '"Expected: I can type 10 in shower minutes, and typing -5 is rejected with a message. Actual: 10 works, but -5 is accepted. They don\'t match."',
        ],
        submission: {
          instructions: "What you expected, what actually happened, and whether they matched.",
          fields: [
            { id: "expected", label: "What you expected", kind: "long_text", required: true },
            { id: "actual", label: "What actually happened", kind: "long_text", required: true },
            {
              id: "matched",
              label: "Did they match?",
              kind: "choice",
              required: true,
              options: ["Matched", "Didn't match"],
            },
          ],
        },
        requires_approval: false,
        duration_min: 7,
        duration_estimated: true,
        capabilities: { primary: ["Verification", "Critical thinking"], secondary: [] },
      },
    },
    {
      ...B2,
      slug: "d3-b2-6",
      activity_code: "B2.6",
      title: "Build - Debug and improve",
      description:
        'If the result didn\'t match, find and fix the problem: observe what\'s happening, compare it with what you expected, think about what might explain it, then ask AI about that specific problem. Review the fix, re-test, and check the rest of the app still works. Don\'t tell AI to "fix everything". If everything matched in B2.5, write "No issue found" and say what you checked.',
      ai_mode: "human_ai_collaboration",
      config: {
        ai_note: "you describe the exact problem and check the fix. AI investigates and corrects the code.",
        ai_optional: false,
        hints: [
          "Observe, compare, investigate, consult AI, correct, re-test.",
          "A good report says what you tested, what you expected and what you got.",
          "After the fix, test the feature again and quickly check older parts of the app.",
        ],
        examples: [
          '"I typed -5 for shower minutes. I expected it to be rejected, but the app accepted it. Find out why, explain the likely cause in simple language, fix it and keep everything else working. Then tell me how to check the fix."',
        ],
        submission: {
          instructions:
            'The problem, the message you sent AI, and your re-test result; or "No issue found" and what you checked.',
          fields: [
            { id: "problem", label: 'The problem, or "No issue found"', kind: "long_text", required: true },
            {
              id: "what_you_did",
              label: "The message you sent AI and your re-test result, or what you checked",
              kind: "long_text",
              required: true,
            },
          ],
        },
        thinking: {
          question: "What did you think was wrong before you asked AI?",
          fields: [
            {
              id: "thinking_guess",
              label: 'Your guess (or "none" if there was no issue)',
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 12,
        duration_estimated: true,
        capabilities: { primary: ["Problem-solving"], secondary: ["Judgment"] },
      },
    },
    {
      ...B2,
      slug: "d3-b2-7",
      activity_code: "B2.7",
      title: "Build - Save the verified feature",
      description:
        "When the feature works, save a version of your project to GitHub. Codex can run the commands. Your job is to know what you're saving, what changed and what you checked. Write a save message that says which feature was added.",
      ai_mode: "human_directed_ai_execution",
      config: {
        ai_note: "Codex runs the save commands. You decide when to save and write the message.",
        ai_optional: false,
        hints: [
          "Only save after the feature is checked.",
          'A good save message names the feature, like "Add input form (feature 1 verified)".',
          "Each save is a safe point you can go back to if something breaks later.",
        ],
        examples: [
          '"Add water-use input form: accepts valid values and rejects negative numbers (feature 1 verified)."',
        ],
        submission: {
          instructions:
            "Your save message, and one sentence on what changed and what you checked. Feature 1 is now complete.",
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

    // ── B2 · short cycle for Features 2 and 3 ────────────────────────────
    ...shortCycleCards(3, 2, B2.block_number),
    ...shortCycleCards(3, 3, B2.block_number),
  ],
};

export default day3;
