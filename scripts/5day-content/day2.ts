// Day 2 — Problem, Design & Plan.
//
// The 18 capstone cards of Stages 1-3, from docs/bwai-activities-stages-1-3.md.
// Descriptions, instructions, hints and examples are verbatim from that doc;
// field labels are derived from each card's "Expected submission".
//
// Duration and capabilities are instructor-only — never rendered for students.

import { DayContent } from "./types";

const P1 = { group_code: "P1", group_title: "Define the problem", block_number: 1 };
const D1 = { group_code: "D1", group_title: "High-level solution design", block_number: 2 };
const D2 = { group_code: "D2", group_title: "Detailed solution design", block_number: 3 };
const PL1 = { group_code: "PL1", group_title: "Create the build plan", block_number: 4 };

const day2: DayContent = {
  session_number: 2,
  title: "Problem, Design & Plan",
  cards: [
    // ── P1 · Define the problem ──────────────────────────────────────────
    {
      slug: "d2-p1-1",
      activity_code: "P1.1",
      title: "Define the Problem - Explore and select a problem",
      description:
        "Pick the problem you'll build for. Browse the problem bank, shortlist the ones that interest you, and choose one. You can also bring your own problem, but your instructor has to approve it. Then say in a sentence or two why you chose it.",
      ...P1,
      ai_mode: "ai_consultation",
      config: {
        ai_note: "choose on your own first. You can ask AI about your shortlist, but the choice is yours.",
        ai_optional: true,
        hints: [
          "Look through the categories: which one do you actually care about?",
          "Check the difficulty rating: can you finish this in a week?",
          'Ask yourself: "Would I want to use an app that fixes this?"',
        ],
        examples: [
          '"Problem: household water use. Why: my family\'s water bill went up and nobody knows where the water goes."',
        ],
        submission: {
          instructions:
            "Problem brief, part 1: the problem you chose, and one or two sentences on why you chose it.",
          fields: [
            { id: "problem", label: "The problem you chose", kind: "short_text", required: true },
            { id: "why", label: "Why you chose it", kind: "long_text", required: true },
          ],
        },
        requires_approval: false,
        duration_min: 8,
        duration_estimated: false,
        capabilities: { primary: ["Agency", "Judgment"], secondary: ["Creativity"] },
      },
    },
    {
      slug: "d2-p1-2",
      activity_code: "P1.2",
      title: "Define the Problem - Understand the problem",
      description:
        "Before thinking about an app, find out more about the problem. First write down what you already know. Then find out what you're missing: ask AI or use the resources for your problem, and check anything important it tells you. Finish by writing the problem in your own words.",
      ...P1,
      ai_mode: "ai_consultation",
      config: {
        ai_note:
          "write your own thinking first. AI can teach you about the topic; you decide what's true and what matters.",
        ai_optional: false,
        hints: [
          "Think, investigate, consult, verify, explain: what do I know, what am I missing, what can AI teach me, what should I check, what do I understand now?",
          "Why might people use more water than they need? Do they know how much they use?",
          "What would people need to know to make better choices?",
        ],
        examples: [
          '"Before: people waste water because they don\'t care. After: most families don\'t know how much water their daily activities use, so they can\'t tell what to change. Finding: showers and laundry are some of the biggest water uses at home."',
        ],
        submission: {
          instructions:
            "Problem brief, part 2: the problem in one or two sentences, in your own words, plus one or two things you found out.",
          fields: [
            {
              id: "problem_in_own_words",
              label: "The problem in your own words",
              kind: "long_text",
              required: true,
            },
            { id: "findings", label: "One or two things you found out", kind: "long_text", required: true },
          ],
        },
        thinking: {
          question: "What did you think before you looked into it, and what did you check?",
          fields: [
            {
              id: "thinking_first_description",
              label: "Your first description of the problem",
              kind: "long_text",
              required: true,
            },
            {
              id: "thinking_checked",
              label: "One thing you checked, and how",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 7,
        duration_estimated: false,
        capabilities: { primary: ["Critical thinking", "Problem-solving"], secondary: ["Judgment"] },
      },
    },
    {
      slug: "d2-p1-3",
      activity_code: "P1.3",
      title: "Define the Problem - Understand the user",
      description:
        'Decide who you\'re building for and what they need. Pick one specific kind of person, not "everyone". Describe their situation and the one thing they need help with. Someone you know, or a believable made-up person, is fine.',
      ...P1,
      ai_mode: "ai_consultation",
      config: {
        ai_note: "think it through yourself first. AI can help you picture the user's situation.",
        ai_optional: true,
        hints: [
          "Who actually has this problem?",
          "Picture one real person: when does the problem show up for them?",
          'Finish the sentence: "___ needs help with ___."',
        ],
        examples: [
          '"User: household members who want to use less water. Need: understand which daily activities use the most water."',
        ],
        submission: {
          instructions:
            "Problem brief, part 3: who the user is, their situation, and what they need, in two or three sentences.",
          fields: [
            {
              id: "user_and_need",
              label: "Who your user is, their situation, and what they need",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 5,
        duration_estimated: false,
        capabilities: { primary: ["Critical thinking"], secondary: ["Communication"] },
      },
    },
    {
      slug: "d2-p1-4",
      activity_code: "P1.4",
      title: "Define the Problem - Define success",
      description:
        'Describe what your user should be able to do once the problem is solved. Write it from the user\'s side, not as app features: "help a family understand its water use" is success, "build a water calculator" is a feature.',
      ...P1,
      ai_mode: "ai_consultation",
      config: {
        ai_note: "write it yourself first. You can then ask AI to review it.",
        ai_optional: true,
        hints: [
          'Finish: "After using my app, the user can ___."',
          'Avoid feature words like "button", "chart" or "calculator".',
          'Could you check it later? "See which activity uses the most water" can be checked; "feel better" can\'t.',
        ],
        examples: [
          '"Success: users can estimate how much water their household uses and spot where they could use less."',
        ],
        submission: {
          instructions:
            "Problem brief, part 4: one to three success points, written from the user's side. The Problem brief is now complete.",
          fields: [
            {
              id: "success_points",
              label: "Your success points (one to three)",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 5,
        duration_estimated: false,
        capabilities: { primary: ["Judgment"], secondary: ["Verification", "Agency"] },
      },
    },

    // ── D1 · High-level solution design ──────────────────────────────────
    {
      slug: "d2-d1-1",
      activity_code: "D1.1",
      title: "Design - Generate alternative solutions",
      description:
        "Look at your problem brief. Come up with at least two different ways an app could help your user. Make them really different, not the same idea with small changes. Write your own ideas before asking AI.",
      ...D1,
      ai_mode: "ai_consultation",
      config: {
        ai_note: "your first ideas must come from you. After that, you can ask AI for more ideas.",
        ai_optional: true,
        hints: [
          "What does your user need to know before they can change anything?",
          'Should the app calculate something, track something over time, compare things, or let the user try "what if"?',
          'Common shapes: a calculator, a tracker, a planner, a quiz or challenge, a "what if" simulator.',
        ],
        examples: [
          '"1. Water calculator: enter daily activities and get an estimate of daily water use. 2. Consumption tracker: log water use every day and see the week. 3. What-if simulator: change habits and see how much water you\'d save."',
        ],
        submission: {
          instructions:
            "Two or three solution ideas, each in one or two sentences: what the app does and how it helps the user.",
          fields: [
            { id: "ideas", label: "Your two or three solution ideas", kind: "long_text", required: true },
          ],
        },
        thinking: {
          question: "Did you ask AI for more ideas, and did you add any?",
          fields: [
            {
              id: "thinking_ai_ideas",
              label: 'Ideas you added from AI (or "none")',
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 5,
        duration_estimated: true,
        capabilities: { primary: ["Creativity"], secondary: ["Agency"] },
      },
    },
    {
      slug: "d2-d1-2",
      activity_code: "D1.2",
      title: "Design - Evaluate alternative solutions",
      description:
        "Compare your ideas. Rate each one from 1 to 5 on three things: useful for the user, realistic to build in the course time, and interesting to create. You can ask AI for its view too. The highest score doesn't have to win, but you'll need a reason.",
      ...D1,
      ai_mode: "ai_consultation",
      config: {
        ai_note: "AI can point out strengths and weaknesses. Your ratings are your own.",
        ai_optional: false,
        hints: [
          "Go back to your success points: which idea reaches the most of them?",
          "Ideas that need data every day or lots of screens are harder to build.",
          'Ask AI: "What could go wrong with each idea for this user?"',
        ],
        examples: [
          '"Water calculator: useful 4, realistic 5, interesting 3 = 12. Consumption tracker: useful 4, realistic 3, interesting 4 = 11. What-if simulator: useful 5, realistic 3, interesting 5 = 13."',
        ],
        submission: {
          instructions:
            "Your 1-to-5 ratings for each idea on the three criteria, with a one-line reason for each idea.",
          fields: [
            {
              id: "idea_1",
              label: "Idea 1: ratings (useful, realistic, interesting) and reason",
              kind: "short_text",
              required: true,
              placeholder: "e.g. 4, 5, 3. Easy to build and gives an answer right away",
            },
            { id: "idea_2", label: "Idea 2: ratings and reason", kind: "short_text", required: true },
            // D1.1 asks for two OR three ideas, so the third is optional.
            { id: "idea_3", label: "Idea 3: ratings and reason", kind: "short_text", required: false },
          ],
        },
        thinking: {
          question: "What did the AI say about your ideas, and what did you disagree with?",
          fields: [
            {
              id: "thinking_ai_answer",
              label: "The AI's answer",
              kind: "text_or_file",
              required: true,
              accept: ["image"],
              placeholder: "Paste the AI's answer here...",
            },
            {
              id: "thinking_disagreement",
              label: "One point you disagreed with, and why",
              kind: "long_text",
              required: true,
              placeholder: "I disagreed with... because...",
            },
          ],
        },
        requires_approval: false,
        duration_min: 5,
        duration_estimated: true,
        capabilities: { primary: ["Judgment", "Critical thinking"], secondary: ["Problem-solving"] },
      },
    },
    {
      slug: "d2-d1-3",
      activity_code: "D1.3",
      title: "Design - Select and justify a solution",
      description:
        "Choose the solution you will build. Explain why it's the best choice: it should help your user, be realistic to build, and fit the problem in your brief.",
      ...D1,
      ai_mode: "human_only",
      config: {
        ai_note: "this is your decision.",
        ai_optional: false,
        hints: [
          "Use your ratings, but you can pick a lower-scoring idea if you can explain why.",
          "Check: does it fit the problem in your brief?",
          "Your reason should mention your user and the time you have.",
        ],
        examples: [
          '"I\'ll build the water calculator. The what-if simulator scored higher, but the calculator gives the family an answer right away without needing data from past days, and I\'m sure I can finish it."',
        ],
        submission: {
          instructions:
            "Your chosen solution and two or three sentences on why you chose it over the others.",
          fields: [
            { id: "chosen_solution", label: "Your chosen solution", kind: "short_text", required: true },
            { id: "why", label: "Why you chose it over the others", kind: "long_text", required: true },
          ],
        },
        requires_approval: false,
        duration_min: 5,
        duration_estimated: true,
        capabilities: { primary: ["Judgment", "Agency"], secondary: ["Communication"] },
      },
    },
    {
      slug: "d2-d1-4",
      activity_code: "D1.4",
      title: "Design - Define the solution concept",
      description:
        "Describe your chosen solution simply: who uses it, what information they put in, what the app does with it, and what they get out of it. Work on it together with AI, then make sure every part makes sense to you.",
      ...D1,
      ai_mode: "human_ai_collaboration",
      config: {
        ai_note: "you and AI shape the description together. You check it still matches your idea.",
        ai_optional: false,
        hints: [
          'Fill in: "The user ___ puts in ___, the app ___, and the user gets ___."',
          "Keep it to what the app does, not how it looks.",
          "Read it back: does it solve the problem in your brief?",
        ],
        examples: [
          '"Household member → puts in daily water-use information → Every Drop Counts estimates and analyzes water use → the user gets a consumption estimate and water-saving insights."',
        ],
        submission: {
          instructions:
            'Your Solution concept: the "user → input → app → result" line, plus one or two sentences on how it addresses the problem. The Solution concept is now complete.',
          fields: [
            {
              id: "concept_line",
              label: 'Your "user → input → app → result" line',
              kind: "short_text",
              required: true,
            },
            {
              id: "how_it_addresses",
              label: "How it addresses the problem",
              kind: "long_text",
              required: true,
            },
          ],
        },
        thinking: {
          question: "What did AI change or add to your description, and what did you keep or remove?",
          fields: [
            { id: "thinking_kept", label: "One AI change you kept, and why", kind: "long_text", required: true },
            {
              id: "thinking_dropped",
              label: "One AI change you didn't keep, and why",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 5,
        duration_estimated: false,
        capabilities: { primary: ["Problem-solving"], secondary: ["Communication"] },
      },
    },

    // ── D2 · Detailed solution design ────────────────────────────────────
    {
      slug: "d2-d2-1",
      activity_code: "D2.1",
      title: "Design - Define the user scenario",
      description:
        "Write a short, realistic story of someone using your app: who they are, what situation they're in, and what they want to get done. Stick to one main situation.",
      ...D2,
      ai_mode: "ai_consultation",
      config: {
        ai_note: "write it yourself first. AI can help make it more realistic.",
        ai_optional: true,
        hints: [
          "Start from your user in the problem brief.",
          "Answer: who, when, where, and what they want to walk away with.",
          "Keep it to the one situation that matters most, not every possible use.",
        ],
        examples: [
          '"A family member wants to understand how much water the household uses in a typical day and which activities use the most."',
        ],
        submission: {
          instructions: "Your user scenario in two to four sentences.",
          fields: [{ id: "scenario", label: "Your user scenario", kind: "long_text", required: true }],
        },
        requires_approval: false,
        duration_min: 5,
        duration_estimated: true,
        capabilities: { primary: ["Critical thinking"], secondary: ["Communication"] },
      },
    },
    {
      slug: "d2-d2-2",
      activity_code: "D2.2",
      title: "Design - Design the user journey",
      description:
        "Map the steps your user takes, from opening the app to getting what they came for. Write numbered steps or draw boxes and arrows. Then ask AI if any step is missing or confusing.",
      ...D2,
      ai_mode: "ai_consultation",
      config: {
        ai_note: "design the journey yourself. AI can point out gaps; you decide what to change.",
        ai_optional: false,
        hints: [
          "Step 1 is where the user starts: what do they see first?",
          "Each step is one action: open, type, choose, click, read.",
          "The last step is the result. Does it give the user what your scenario said they wanted?",
        ],
        examples: [
          '"1. Open the app. 2. Enter shower minutes, laundry loads and toilet flushes for a normal day. 3. Click Calculate. 4. See the estimated daily total. 5. Compare activities to see which uses the most water."',
        ],
        submission: {
          instructions: "Your user journey: numbered steps from start to result (text), or a photo of your drawing.",
          fields: [
            {
              id: "journey",
              label: "Your user journey",
              kind: "text_or_file",
              required: true,
              accept: ["image"],
              placeholder: "1. Open the app...",
            },
          ],
        },
        thinking: {
          question: "Why did you put the steps in this order, and did you change anything after asking AI?",
          fields: [
            {
              id: "thinking_order",
              label: "Why this order, and what you changed after asking AI",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 10,
        duration_estimated: true,
        capabilities: { primary: ["Creativity", "Problem-solving"], secondary: ["Communication"] },
      },
    },
    {
      slug: "d2-d2-3",
      activity_code: "D2.3",
      title: "Design - Define application inputs, logic and outputs",
      description:
        "Work out what goes into your app, what the app does with it, and what comes out. List the inputs (what the user enters or picks), the process (the calculations or rules the app follows) and the outputs (what the user gets back). Then test your logic with one example using real numbers.",
      ...D2,
      ai_mode: "ai_consultation",
      config: {
        ai_note: "work out the logic yourself first. AI can spot missing inputs or rules; you decide.",
        ai_optional: false,
        hints: [
          "Inputs: everything the user types, picks or clicks.",
          'Process: what the app does with the inputs, in plain words, like "work out water for each activity and add them up".',
          "Outputs: every number, message or chart the user sees. Check each output has the inputs it needs.",
        ],
        examples: [
          '"Input: shower minutes, laundry loads, toilet flushes. Process: estimate the water for each activity, then add them up. Output: total daily water use, a breakdown by activity, and tips. Example: a 10-minute shower at 8 litres per minute uses 80 litres."',
        ],
        submission: {
          instructions:
            "Your input, process and output lists, plus one worked example with numbers showing how the process turns inputs into an output.",
          fields: [
            { id: "inputs", label: "Your inputs", kind: "long_text", required: true },
            { id: "process", label: "Your process", kind: "long_text", required: true },
            { id: "outputs", label: "Your outputs", kind: "long_text", required: true },
            {
              id: "worked_example",
              label: "Your worked example with numbers",
              kind: "long_text",
              required: true,
            },
          ],
        },
        thinking: {
          question: "What did AI suggest adding or changing, and what did you keep?",
          fields: [
            {
              id: "thinking_ai_suggestions",
              label: "The AI's suggestions",
              kind: "text_or_file",
              required: true,
              accept: ["image"],
              placeholder: "Paste the AI's suggestions here...",
            },
            {
              id: "thinking_not_used",
              label: "Your reason for each suggestion you didn't use",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 10,
        duration_estimated: true,
        capabilities: { primary: ["Problem-solving"], secondary: ["Critical thinking"] },
      },
    },
    {
      slug: "d2-d2-4",
      activity_code: "D2.4",
      title: "Design - Design the user interface",
      description:
        "Draw the main screen of your app on paper first: every input and output from D2.3, the buttons, and where the results show up. After your own sketch, you can use AI to explore or improve the design. Boxes and words are enough.",
      ...D2,
      ai_mode: "human_ai_collaboration",
      config: {
        ai_note: "your first sketch must be your own. After that, you can work with AI to improve it.",
        ai_optional: false,
        hints: [
          "Put things in the order the user meets them in your journey, top to bottom.",
          "Every input needs a box, a choice or a slider; every output needs a place to show up.",
          "Would someone new know what to do first? Do they see something happen when they click?",
        ],
        examples: [
          '"First sketch: title at the top, three boxes (shower minutes, laundry loads, toilet flushes), a Calculate button and a result box. Refined: added a small bar chart under the total to show which activity uses the most."',
        ],
        submission: {
          instructions:
            "A photo of your first hand-drawn sketch, and your refined design (photo, screenshot or drawing). Paper, digital or a simple diagram is fine.",
          fields: [
            {
              id: "first_sketch",
              label: "A photo of your first hand-drawn sketch",
              kind: "file",
              required: true,
              accept: ["image"],
            },
            {
              id: "refined_design",
              label: "Your refined design",
              kind: "file",
              required: true,
              accept: ["image", "pdf"],
            },
          ],
        },
        thinking: {
          question: "What did you change between your first sketch and your refined design, and why?",
          fields: [
            {
              id: "thinking_changes",
              label: "What you changed between the sketch and the refined design, and why",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 12,
        duration_estimated: true,
        capabilities: { primary: ["Creativity"], secondary: ["Communication", "Problem-solving"] },
      },
    },
    {
      slug: "d2-d2-5",
      activity_code: "D2.5",
      title: "Design - Review and refine the design",
      description:
        "Review your whole design: scenario, journey, logic and screen. Find at least one weakness: something confusing, missing, or not helping your user reach a success point. Fix it if needed. You can ask AI to review it too.",
      ...D2,
      ai_mode: "ai_consultation",
      config: {
        ai_note: "review it yourself first; AI can give a second opinion. You decide what to change.",
        ai_optional: true,
        hints: [
          "Go through your success points: which part of the design makes each one happen?",
          'Ask AI: "What would confuse a first-time user?"',
          "Only change what makes the app clearer or closer to your success points.",
        ],
        examples: ['"Weakness: \'laundry loads\' was unclear. Fix: added \'per day\' next to each box."'],
        submission: {
          instructions:
            "The weakness you found, what you changed (or why no change was needed), and your updated design if you changed it. The Solution design is now complete.",
          fields: [
            { id: "weakness", label: "The weakness you found", kind: "long_text", required: true },
            {
              id: "change_made",
              label: "What you changed, or why no change was needed",
              kind: "long_text",
              required: true,
            },
            // Only needed if the design actually changed.
            {
              id: "updated_design",
              label: "Your updated design (only if you changed it)",
              kind: "file",
              required: false,
              accept: ["image", "pdf"],
            },
          ],
        },
        thinking: {
          question: "What feedback did you get, and what did you do with it?",
          fields: [
            {
              id: "thinking_feedback",
              label: "The feedback from your review or from AI",
              kind: "text_or_file",
              required: true,
              accept: ["image"],
            },
            {
              id: "thinking_response",
              label: "What you changed or didn't change because of it",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 8,
        duration_estimated: true,
        capabilities: { primary: ["Judgment", "Critical thinking"], secondary: ["Verification"] },
      },
    },

    // ── PL1 · Create the build plan ──────────────────────────────────────
    {
      slug: "d2-pl1-1",
      activity_code: "PL1.1",
      title: "Plan - Identify features",
      description:
        "Turn your design into a list of features. A feature is one thing the app lets the user do. Go through your user journey step by step and write down what the app needs to do at each step. Make your own list first, then ask AI if you missed anything.",
      ...PL1,
      ai_mode: "ai_consultation",
      config: {
        ai_note: "your first list comes from you. AI can suggest missing features; you decide what goes on the list.",
        ai_optional: false,
        hints: [
          "Each step of your journey usually needs at least one feature.",
          "Every input and output from D2.3 should be covered.",
          'Write each feature as something the app does: "calculates daily water use", not "a result box".',
        ],
        examples: [
          '"Enter daily activities → input form. Calculate water use → calculation. See the total → results summary. Understand patterns → visual breakdown. Explore savings → what-if simulation. Learn how to save → recommendations."',
        ],
        submission: {
          instructions: "Your final feature list, one feature per line.",
          fields: [
            {
              id: "feature_list",
              label: "Your final feature list (one per line)",
              kind: "long_text",
              required: true,
            },
          ],
        },
        thinking: {
          question: "What was on your list before asking AI, and what changed after?",
          fields: [
            {
              id: "thinking_first_list",
              label: "Your first list, before asking AI",
              kind: "long_text",
              required: true,
            },
            {
              id: "thinking_changes",
              label: "Each feature you added or removed after asking AI, with a reason",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 5,
        duration_estimated: true,
        capabilities: { primary: ["Problem-solving"], secondary: ["Critical thinking"] },
      },
    },
    {
      slug: "d2-pl1-2",
      activity_code: "PL1.2",
      title: "Plan - Define feature behaviour",
      description:
        "A feature name isn't enough to tell AI what to build. For each feature you think is essential, write its name, why the user needs it, what should happen, and how you'll check that it works. You don't need to know how to code it, only what it should do.",
      ...PL1,
      ai_mode: "ai_consultation",
      config: {
        ai_note: "write each feature yourself first. AI can point out anything unclear; you decide.",
        ai_optional: false,
        hints: [
          '"Build a water calculator" leaves AI guessing; say what goes in and what comes out.',
          'Fill in: "When the user ___, the app should ___."',
          'Your check should use real numbers you can test: "I\'ll know it works when ___."',
        ],
        examples: [
          '"F2, Calculate water consumption. Why: the user needs a total to understand their water use. What should happen: work out the water for each activity and add them up. How I\'ll check it: with a 10-minute shower at 8 litres per minute, the shower should show 80 litres."',
        ],
        submission: {
          instructions:
            "For each essential feature: its name, why the user needs it, what should happen, and how you'll check it works.",
          fields: [
            {
              id: "feature_behaviour",
              label:
                "For each essential feature: name, why the user needs it, what should happen, and how you'll check it",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 8,
        duration_estimated: true,
        capabilities: { primary: ["Problem-solving", "Verification"], secondary: [] },
      },
    },
    {
      slug: "d2-pl1-3",
      activity_code: "PL1.3",
      title: "Plan - Prioritize and scope features",
      description:
        "Decide what your app must have. Sort every feature into Must have (without it, the app can't do its main job), Should have (makes the app clearly better, but isn't essential) or Could have (only once the core works). Your Must haves are your minimum useful product. You can ask AI what it thinks, but you decide.",
      ...PL1,
      ai_mode: "ai_consultation",
      config: {
        ai_note: "AI can comment on your choices. The final decision is yours.",
        ai_optional: false,
        hints: [
          "Aim for about three or four Must haves, fewer if they're complicated.",
          "Check your success points: features that make them happen are usually Must.",
          "Too many features is the most common reason projects don't get finished.",
        ],
        examples: [
          '"Must: water-use input form, consumption calculation, total consumption summary. Should: visual breakdown, water-saving recommendations. Could: what-if simulation, weekly history."',
        ],
        submission: {
          instructions:
            "Every feature sorted into Must, Should and Could, with your Must haves listed as your minimum useful product.",
          fields: [
            { id: "must_have", label: "Must have", kind: "long_text", required: true },
            // Should/Could can legitimately be empty for a tight scope.
            { id: "should_have", label: "Should have", kind: "long_text", required: false },
            { id: "could_have", label: "Could have", kind: "long_text", required: false },
          ],
        },
        thinking: {
          question: "Which feature was hardest to place, and why did you put it where you did?",
          fields: [
            {
              id: "thinking_hardest",
              label: "Which feature was hardest to place, and why",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 5,
        duration_estimated: false,
        capabilities: { primary: ["Judgment", "Agency"], secondary: ["Critical thinking"] },
      },
    },
    {
      slug: "d2-pl1-4",
      activity_code: "PL1.4",
      title: "Plan - Define the implementation sequence",
      description:
        "Put your features in the order you'll build them. Some features need others to exist first: you can't show a total before the calculation works. Plan the order with AI, then make sure it makes sense to you. For each step, write what will be working once it's done.",
      ...PL1,
      ai_mode: "human_ai_collaboration",
      config: {
        ai_note: "you and AI work out the order together. You check every step and own the final order.",
        ai_optional: false,
        hints: [
          'Ask for each feature: "What has to exist before this can work?"',
          "Start with setting up the project, then the Must haves, then check they work before adding anything else.",
          "Every step should end with something you can open and see.",
        ],
        examples: [
          '"1. Set up the project → project ready. 2. Input form → user can enter information. 3. Calculation → inputs are processed correctly. 4. Results → user sees the total. 5. Check the core features → minimum useful product works. 6. Visual breakdown → better experience. 7. Optional features → extras added."',
        ],
        submission: {
          instructions: "Your build order: each step numbered, with what will be working after it.",
          fields: [
            {
              id: "build_order",
              label: "Your build order (numbered, with what works after each step)",
              kind: "long_text",
              required: true,
            },
          ],
        },
        thinking: {
          question: "Why does each feature come where it does?",
          fields: [
            {
              id: "thinking_dependencies",
              label: "For two features: what each one depends on",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 5,
        duration_estimated: true,
        capabilities: { primary: ["Problem-solving"], secondary: ["Agency"] },
      },
    },
    {
      slug: "d2-pl1-5",
      activity_code: "PL1.5",
      title: "Plan - Review and prepare the plan",
      description:
        "Check your whole plan one last time: does it fit the build time, and do you understand every part? Then get your project instructions file (AGENTS.md) ready. Open a new project folder in VS Code, paste your problem brief, solution design and build plan into Codex, and ask it to write AGENTS.md in that folder. This file tells Codex what you're building, the rules to follow and the build order. Read it, fix anything wrong, and approve it.",
      ...PL1,
      ai_mode: "human_directed_ai_execution",
      config: {
        ai_note:
          "Codex writes the project instructions file from your earlier work. You review, correct and approve them.",
        ai_optional: false,
        hints: [
          "Building happens on Day 3 and the start of Day 4: can your Must haves fit, with time left for fixing?",
          "Check the instructions match your plan: same features, same order, nothing extra.",
          'Good instructions include rules like "build one feature at a time" and "don\'t add features I didn\'t ask for".',
        ],
        examples: [
          '"AGENTS.md for Every Drop Counts. Goal: help households understand their daily water use. Rules: a simple browser app with no logins or database; build one feature at a time; don\'t add features I didn\'t ask for; explain changes in simple words. Build order: input form, calculation, results summary, then the visual breakdown if there\'s time."',
        ],
        submission: {
          instructions:
            "Your approved build plan, and the full text of your approved AGENTS.md (pasted). The Build plan is now complete.",
          fields: [
            { id: "approved_plan", label: "Your approved build plan", kind: "long_text", required: true },
            {
              id: "agents_md",
              label: "Your approved AGENTS.md",
              kind: "text_or_file",
              required: true,
              accept: ["text_file"],
              placeholder: "Paste the full text of your AGENTS.md here...",
            },
          ],
        },
        thinking: {
          question: "What did you change in the AI-made project instructions or your plan, and why?",
          fields: [
            {
              id: "thinking_changes",
              label: "Each change you made and why (or why nothing needed changing)",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 7,
        duration_estimated: true,
        capabilities: { primary: ["Judgment"], secondary: ["Metacognition"] },
      },
    },
  ],
};

export default day2;
