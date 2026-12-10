// Day 4 — Build & Test.
//
// Feature 4's short cycle finishes Stage 4's B2, then B3 (Integrate the
// application) closes the Build stage, and Stage 5's T1 (Functional testing)
// and T2 (User testing and improvement) follow.
//
// Duration and capabilities are instructor-only — never rendered for students.

import { DayContent } from "./types";
import { shortCycleCards } from "./short-cycle";

const B3 = { group_code: "B3", group_title: "Integrate the application", block_number: 2 };
const T1 = { group_code: "T1", group_title: "Functional testing", block_number: 3 };
const T2 = { group_code: "T2", group_title: "User testing and improvement", block_number: 4 };

const day4: DayContent = {
  session_number: 4,
  title: "Build & Test",
  cards: [
    // ── B2 · short cycle for Feature 4 ───────────────────────────────────
    ...shortCycleCards(4, 4, 1),

    // ── B3 · Integrate the application ───────────────────────────────────
    {
      ...B3,
      slug: "d4-b3-1",
      activity_code: "B3.1",
      title: "Build - Review implemented features",
      description:
        "Go through your Build plan feature by feature and check where each one stands: built and checked, built but with problems, or not built yet. Make sure every Must have is built.",
      ai_mode: "human_only",
      config: {
        ai_note: "compare your app with your own plan.",
        ai_optional: false,
        hints: [
          "Start with your Must haves; they matter most.",
          "Use your save messages to see what you finished.",
          "A Should have that isn't built is fine; a missing Must have isn't.",
        ],
        examples: [
          '"Input form: built and checked. Calculation: built and checked. Results summary: built and checked. Visual breakdown (Should have): not built."',
        ],
        submission: {
          instructions:
            "Every feature from your Build plan with its status: built and checked, built with problems, or not built.",
          fields: [
            {
              id: "feature_status",
              label: "Every feature with its status",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 10,
        duration_estimated: true,
        capabilities: { primary: ["Judgment"], secondary: ["Verification"] },
      },
    },
    {
      ...B3,
      slug: "d4-b3-2",
      activity_code: "B3.2",
      title: "Build - Verify feature interactions",
      description:
        "Go through your whole user journey once with one realistic example, from opening the app to getting the result. Check that information passes correctly from one feature to the next: what you enter should be what gets calculated, and what gets calculated should be what's shown.",
      ai_mode: "human_only",
      config: {
        ai_note: "walk through the journey yourself.",
        ai_optional: false,
        hints: [
          "Use the user scenario from D2.1 as your example.",
          "Watch for places where a value changes, disappears or shows up wrong between features.",
          "Write down where it breaks, not just that it breaks.",
        ],
        examples: [
          '"I entered a normal day: a 10-minute shower, laundry and toilet flushes. The calculation used all three values, and the results box showed the combined total with a breakdown for each activity. Everything matched."',
        ],
        submission: {
          instructions:
            'The example you used, the final result you got, and any place where information didn\'t pass correctly between features (or "none").',
          fields: [
            { id: "example_used", label: "The example you used", kind: "long_text", required: true },
            { id: "final_result", label: "The final result you got", kind: "long_text", required: true },
            {
              id: "issues",
              label: 'Any place where information didn\'t pass correctly (or "none")',
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 10,
        duration_estimated: true,
        capabilities: { primary: ["Problem-solving"], secondary: ["Verification"] },
      },
    },
    {
      ...B3,
      slug: "d4-b3-3",
      activity_code: "B3.3",
      title: "Build - Review the complete user experience",
      description:
        "Look at your app as a first-time user would. Is it clear where to start? Is the layout tidy and consistent? Does it still work on a smaller screen? Are the labels easy to read and understand? List the issues you notice. You can ask AI for a second opinion.",
      ai_mode: "ai_consultation",
      config: {
        ai_note: "review it yourself first. AI can point out things you missed; you decide what matters.",
        ai_optional: true,
        hints: [
          "Make the browser window narrow, or open the app on a phone.",
          "Read every label: would someone new understand it?",
          "Ask yourself: could a user finish the journey without asking you anything?",
        ],
        examples: [
          '"Issues: the results box overlaps the form on a small screen; \'loads\' doesn\'t say \'per day\'. Fine: layout and colours are consistent."',
        ],
        submission: {
          instructions:
            'One to three experience issues you found, and where they are (or "none", with what you checked).',
          fields: [
            {
              id: "experience_issues",
              label: 'One to three experience issues and where they are (or "none", with what you checked)',
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 10,
        duration_estimated: true,
        capabilities: { primary: ["Judgment"], secondary: ["Critical thinking"] },
      },
    },
    {
      ...B3,
      slug: "d4-b3-4",
      activity_code: "B3.4",
      title: "Build - Resolve integration issues",
      description:
        "Look at all the issues from B3.1 to B3.3 and decide which matter most. Fix them with Codex one at a time, describing each problem exactly, and re-test after each fix. Save your work. Finally, go through the whole user journey one last time.",
      ai_mode: "human_directed_ai_execution",
      config: {
        ai_note: "you choose which issues to fix and describe them. Codex makes the changes.",
        ai_optional: false,
        hints: [
          "Fix whatever stops the user journey first, then whatever confuses users, then small polish.",
          "One issue per message to Codex, then re-test.",
          "Not every issue has to be fixed now; the Test stage will find more.",
        ],
        examples: [
          '"Fixed: results box overlapping on small screens; added \'per day\' to the labels. Left for later: colour tweaks, because they don\'t stop anyone using the app. Saved as \'Integrate features: layout and label fixes\'."',
        ],
        submission: {
          instructions:
            "The issues you fixed, any you left and why, your final save message, and a screenshot of your app at the end of the user journey. The Functional application is now complete.",
          fields: [
            { id: "issues_fixed", label: "The issues you fixed", kind: "long_text", required: true },
            { id: "issues_left", label: "Any you left, and why", kind: "long_text", required: true },
            { id: "save_message", label: "Your final save message", kind: "short_text", required: true },
            {
              id: "journey_screenshot",
              label: "A screenshot of your app at the end of the user journey",
              kind: "file",
              required: true,
              accept: ["image"],
            },
          ],
        },
        thinking: {
          question: "Which issue did you decide not to fix, and why?",
          fields: [
            {
              id: "thinking_not_fixed",
              label: 'Which issue you decided not to fix, and why (or "none")',
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 25,
        duration_estimated: true,
        capabilities: { primary: ["Problem-solving", "Judgment"], secondary: [] },
      },
    },

    // ── T1 · Functional testing ──────────────────────────────────────────
    {
      ...T1,
      slug: "d4-t1-1",
      activity_code: "T1.1",
      title: "Test - Define representative test scenarios",
      description:
        'Look back at the "how I\'ll check it" lines in your Build plan and the success points in your Problem brief. Write three to five test scenarios that together cover all your essential features. Use the four kinds: a normal scenario, invalid input, a boundary scenario (zero, empty or very large values) and one full user journey. Write your own first, then ask AI if you missed an important case.',
      ai_mode: "ai_consultation",
      config: {
        ai_note: "your scenarios come from you first. AI can suggest missing cases; you decide which to add.",
        ai_optional: false,
        hints: [
          "Normal: does it work with typical inputs?",
          "Invalid: what if the user types something wrong, like a negative number?",
          "Boundary: what about zero or an empty box? End-to-end: can the user finish the whole journey?",
        ],
        examples: [
          '"TC1: 10-minute shower at 8 L/min. TC2: shower duration is zero. TC3: negative shower duration. TC4: a required field is left empty. TC5: a complete household day, all fields filled in."',
        ],
        submission: {
          instructions:
            "Your three to five test scenarios, each in one line, labelled with its kind (normal, invalid, boundary or end-to-end).",
          fields: [
            {
              id: "scenarios",
              label: "Your three to five test scenarios, each labelled with its kind",
              kind: "long_text",
              required: true,
            },
          ],
        },
        thinking: {
          question: "Which scenarios did you write before asking AI, and which did you add after?",
          fields: [
            {
              id: "thinking_first_list",
              label: 'Your first list, plus any scenario added from AI with a reason (or "no AI used")',
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 7,
        duration_estimated: true,
        capabilities: { primary: ["Critical thinking"], secondary: ["Verification"] },
      },
    },
    {
      ...T1,
      slug: "d4-t1-2",
      activity_code: "T1.2",
      title: "Test - Predict expected results",
      description:
        "Before running any test, write down exactly what your app should do in each scenario. Work it out yourself; don't run the app or ask AI. AI can help build an app, but you have to know what correct looks like.",
      ai_mode: "human_only",
      config: {
        ai_note: "work out the right answers on your own.",
        ai_optional: false,
        hints: [
          "For calculations, do the maths yourself: 10 minutes at 8 litres per minute is 80 litres.",
          "For invalid input, say what the app should do: reject it, show a message, ask again?",
          'Be specific: "shows 0 litres" beats "works fine".',
        ],
        examples: [
          '"TC1: displays 80 litres. TC2: displays 0 litres for the shower. TC3: rejects the input. TC4: asks the user to fill in the missing field. TC5: correctly calculates and shows the combined total."',
        ],
        submission: {
          instructions: "The expected result for each of your test scenarios.",
          fields: [
            {
              id: "expected_results",
              label: "The expected result for each test scenario",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 5,
        duration_estimated: true,
        capabilities: { primary: ["Verification"], secondary: ["Critical thinking"] },
      },
    },
    {
      ...T1,
      slug: "d4-t1-3",
      activity_code: "T1.3",
      title: "Test - Execute and record tests",
      description:
        "Run each test in your app, one at a time. For each, write what actually happened and mark it Pass or Fail by comparing it with your prediction. Record failures honestly; they're useful evidence, not a bad mark.",
      ai_mode: "human_only",
      config: {
        ai_note: "you run the tests and judge the results yourself.",
        ai_optional: false,
        hints: [
          "Do each test exactly as you described it.",
          '"Almost right" is a Fail; write down what was different.',
          "Don't fix anything yet; record everything first.",
        ],
        examples: [
          '"Shower calculation: expected 80 L, actual 80 L, Pass. Negative duration: expected reject input, actual accepts input, Fail. Zero duration: expected 0 L, actual 0 L, Pass."',
        ],
        submission: {
          instructions:
            "Your test record: for each test, the scenario, expected result, actual result and Pass or Fail.",
          fields: [
            {
              id: "test_record",
              label: "Your test record",
              kind: "text_or_file",
              required: true,
              accept: ["text_file"],
              placeholder: "One line per test: scenario, expected, actual, Pass or Fail...",
            },
          ],
        },
        requires_approval: false,
        duration_min: 8,
        duration_estimated: true,
        capabilities: { primary: ["Verification"], secondary: ["Judgment"] },
      },
    },
    {
      ...T1,
      slug: "d4-t1-4",
      activity_code: "T1.4",
      title: "Test - Investigate failures",
      description:
        'For each failed test, work out what might be causing it. Describe the problem to AI precisely: what you tested, what you expected and what happened. Ask it to explain the likely cause in simple words, then decide what to fix. If every test passed, write "No failed tests".',
      ai_mode: "human_ai_collaboration",
      config: {
        ai_note: "you describe the failure and decide on the fix. AI helps find the cause.",
        ai_optional: false,
        hints: [
          'Use "I tested ___, I expected ___, but got ___."',
          "Ask AI to explain the cause before it changes anything.",
          "If more than one test failed, start with the one that affects the user most.",
        ],
        examples: [
          '"I tested a negative shower duration. I expected the app to reject it, but it accepted -5 and showed a negative total. AI: the form doesn\'t check for negative numbers before calculating. Decision: add a check that rejects negative values with a clear message."',
        ],
        submission: {
          instructions: 'For each failed test: the likely cause and what you decided to fix; or "No failed tests".',
          fields: [
            {
              id: "failures",
              label: 'For each failed test: the likely cause and what you decided to fix (or "No failed tests")',
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 5,
        duration_estimated: true,
        capabilities: { primary: ["Problem-solving"], secondary: ["Judgment"] },
      },
    },
    {
      ...T1,
      slug: "d4-t1-5",
      activity_code: "T1.5",
      title: "Test - Correct and re-test",
      description:
        'Ask Codex to make the fix you decided on. Then run the failed test again, and re-run your other tests to check that nothing that worked before is now broken. Add the new results to your test record and save your work. If there were no failures, write "No corrections needed".',
      ai_mode: "human_directed_ai_execution",
      config: {
        ai_note: "Codex makes the fix. You re-test and decide whether it's really fixed.",
        ai_optional: false,
        hints: [
          "One fix at a time, then re-test.",
          "Always re-run your other tests too: a fix can break something else.",
          "Keep the original failure in your record; just add the new result below it.",
        ],
        examples: [
          '"Negative duration after correction: expected reject input, actual rejects input, Pass. Re-ran TC1, TC2, TC4 and TC5: all still Pass. Saved as \'Fix: reject negative values\'."',
        ],
        submission: {
          instructions:
            'Your updated test record, keeping the original failures and adding the re-test results; or "No corrections needed". The Functional Test Record is now complete.',
          fields: [
            {
              id: "updated_test_record",
              label: 'Your updated test record (or "No corrections needed")',
              kind: "text_or_file",
              required: true,
              accept: ["text_file"],
            },
          ],
        },
        requires_approval: false,
        duration_min: 5,
        duration_estimated: true,
        capabilities: { primary: ["Judgment", "Verification"], secondary: [] },
      },
    },

    // ── T2 · User testing and improvement ────────────────────────────────
    {
      ...T2,
      slug: "d4-t2-1",
      activity_code: "T2.1",
      title: "Test - Prepare a user testing scenario",
      description:
        "Write a realistic task for someone else to do with your app. Describe the goal, not the steps: don't say which buttons to press, or you'll be testing your instructions instead of your app.",
      ai_mode: "human_only",
      config: {
        ai_note: "you know what your user is trying to do.",
        ai_optional: false,
        hints: [
          "Start from your user scenario in D2.1.",
          'Begin with "Imagine that you want to ___."',
          "End with something the tester should find out or achieve.",
        ],
        examples: [
          '"Imagine that you want to understand how much water your household uses in a typical day. Use this app to estimate your consumption and find one activity where you could use less water."',
        ],
        submission: {
          instructions: "Your testing task (text).",
          fields: [{ id: "task", label: "Your testing task", kind: "long_text", required: true }],
        },
        requires_approval: false,
        duration_min: 5,
        duration_estimated: true,
        capabilities: { primary: ["Communication"], secondary: ["Critical thinking"] },
      },
    },
    {
      ...T2,
      slug: "d4-t2-2",
      activity_code: "T2.2",
      title: "Test - Observe a user interacting with the app",
      description:
        "Work in your group of three and rotate so everyone's app gets tested. When it's your app: the tester uses it with your task, the reviewer writes down what they see, and you watch without helping, unless the tester is completely stuck. Remember that a classmate may not be your real user.",
      ai_mode: "human_only",
      config: {
        ai_note: "no AI. Watch real people use your app.",
        ai_optional: false,
        hints: [
          "Stay quiet and watch where the tester hesitates or gets confused.",
          "The reviewer answers five questions. Understanding: did they get what the app does? Navigation: did they know where to start? Functionality: could they finish the task? Usability: where did they hesitate? Value: did the result help them?",
          "When you're the tester or reviewer for someone else, be honest and specific.",
        ],
        examples: [
          '"Understanding: yes. Navigation: started straight away. Functionality: finished the task. Usability: paused at the result and asked \'What does 180 mean?\'. Value: couldn\'t tell which activity uses the most water."',
        ],
        submission: {
          instructions:
            "The reviewer's notes on your app, answering the five questions, plus one thing you noticed yourself while watching.",
          fields: [
            {
              id: "reviewer_notes",
              label: "The reviewer's notes, answering the five questions",
              kind: "long_text",
              required: true,
            },
            {
              id: "own_observation",
              label: "One thing you noticed yourself while watching",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 15,
        duration_estimated: true,
        capabilities: { primary: ["Collaboration"], secondary: ["Critical thinking"] },
      },
    },
    {
      ...T2,
      slug: "d4-t2-3",
      activity_code: "T2.3",
      title: "Test - Collect and interpret feedback",
      description:
        "Sort each piece of feedback into a group: personal preference, usability problem, functional problem, a problem with the value the app gives, or a suggestion outside your current plan. You don't have to accept every suggestion, from a classmate or from AI.",
      ai_mode: "ai_consultation",
      config: {
        ai_note: "sort the feedback yourself. AI can give a second opinion on hard cases.",
        ai_optional: true,
        hints: [
          '"I prefer green" is a preference.',
          '"I didn\'t know which button to press" is a usability problem. "The number seems wrong" may be a functional problem.',
          '"Add an account system" is outside your current plan.',
        ],
        examples: [
          '"\'What does 180 mean?\': usability problem. \'Which bar is which activity?\': problem with value, because the user can\'t see what uses the most water. \'Make it blue\': preference. \'Add accounts\': outside current plan."',
        ],
        submission: {
          instructions: "Each piece of feedback you got, with the group you put it in.",
          fields: [
            {
              id: "feedback_sorted",
              label: "Each piece of feedback, with the group you put it in",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 7,
        duration_estimated: true,
        capabilities: { primary: ["Critical thinking"], secondary: ["Judgment"] },
      },
    },
    {
      ...T2,
      slug: "d4-t2-4",
      activity_code: "T2.4",
      title: "Test - Prioritize improvements",
      description:
        "Place each real problem on a simple grid: how much it affects the user, and how much effort it takes to fix. Do first: high impact, low effort. Plan carefully: high impact, high effort. If time permits: low impact, low effort. Postpone: low impact, high effort. Pick at least one meaningful improvement and explain why it matters to your user.",
      ai_mode: "human_only",
      config: {
        ai_note: "you decide what to improve.",
        ai_optional: false,
        hints: [
          'Start with the "do first" box: big help, small fix.',
          "Problems with wrong results or unclear results usually matter most.",
          'Colours and spacing are usually "if time permits".',
        ],
        examples: [
          '"Do first: add units and labels to the result, and name each bar. If time permits: adjust colours. Postpone: account system. Chosen: labels and units, because the tester couldn\'t understand the result, which is the whole point of the app."',
        ],
        submission: {
          instructions:
            "Your chosen improvement or improvements, why each matters to the user, and where your other feedback items landed on the grid.",
          fields: [
            {
              id: "chosen_improvement",
              label: "Your chosen improvement or improvements, and why each matters to the user",
              kind: "long_text",
              required: true,
            },
            {
              id: "grid",
              label: "Where your other feedback items landed on the grid",
              kind: "long_text",
              required: true,
            },
          ],
        },
        requires_approval: false,
        duration_min: 5,
        duration_estimated: true,
        capabilities: { primary: ["Judgment"], secondary: ["Agency"] },
      },
    },
    {
      ...T2,
      slug: "d4-t2-5",
      activity_code: "T2.5",
      title: "Test - Implement and verify an improvement",
      description:
        "Make your chosen improvement using the same short cycle as in Build: give Codex clear instructions, try it, and save it. Take a screenshot before and after, so you can show how watching a real person changed your app.",
      ai_mode: "human_directed_ai_execution",
      config: {
        ai_note: "you describe the improvement and check it. Codex makes the change.",
        ai_optional: false,
        hints: [
          'Take the "before" screenshot first.',
          "Use your instruction format: what, why, expected behaviour, rules, how you'll check it.",
          "Check that your test record from T1 still passes after the change.",
        ],
        examples: [
          '"Before: the result showed \'180\' with three unlabelled bars. After: \'Estimated daily water use: 180 L\', with bars labelled Shower 80 L, Laundry 65 L and Toilet 35 L. Saved as \'Improve result labels after user testing\'."',
        ],
        submission: {
          instructions:
            "Before and after screenshots, what you changed, your check result, and your save message. The User Feedback and Improvement Record is now complete.",
          fields: [
            {
              id: "before_screenshot",
              label: "Before screenshot",
              kind: "file",
              required: true,
              accept: ["image"],
            },
            {
              id: "after_screenshot",
              label: "After screenshot",
              kind: "file",
              required: true,
              accept: ["image"],
            },
            { id: "what_changed", label: "What you changed", kind: "long_text", required: true },
            { id: "check_result", label: "Your check result", kind: "long_text", required: true },
            { id: "save_message", label: "Your save message", kind: "short_text", required: true },
          ],
        },
        requires_approval: false,
        duration_min: 8,
        duration_estimated: true,
        capabilities: { primary: ["Verification"], secondary: ["Problem-solving"] },
      },
    },
  ],
};

export default day4;
