import { describe, it, expect } from "vitest";
import { validateCapstone } from "@/lib/validators";
import {
  CapstoneConfig,
  CapstoneField,
  acceptAttributeFor,
  allowedFormatsSentence,
  fileMatchesKinds,
  firstImageUrl,
  parseFileKinds,
  uploadLabelFor,
} from "@/lib/capstone";

// A minimal card. Tests override `fields` / `thinking` as needed.
function config(fields: CapstoneField[], thinking?: CapstoneConfig["thinking"]): CapstoneConfig {
  return {
    ai_note: "Do this one yourself.",
    ai_optional: false,
    hints: [],
    examples: [],
    submission: { instructions: "Hand this in.", fields },
    thinking,
    requires_approval: false,
    duration_min: 10,
    duration_estimated: false,
    capabilities: { primary: [], secondary: [] },
  };
}

function data(
  values: Record<string, string> = {},
  files: Record<string, { url: string; name: string; type: string }> = {}
) {
  return { values, files, hints_used: 0, example_opened: false };
}

const PNG = { url: "https://example.com/a.png", name: "a.png", type: "image/png" };
const PDF = { url: "https://example.com/a.pdf", name: "a.pdf", type: "application/pdf" };
const MD_NO_TYPE = { url: "https://example.com/AGENTS.md", name: "AGENTS.md", type: "" };

describe("validateCapstone — each field kind", () => {
  it("accepts a filled short_text and rejects an empty one", () => {
    const cfg = config([{ id: "problem", label: "Your problem", kind: "short_text", required: true }]);
    expect(validateCapstone(data({ problem: "Buses are always late" }), cfg).valid).toBe(true);

    const bad = validateCapstone(data({ problem: "   " }), cfg);
    expect(bad.valid).toBe(false);
    expect(bad.reason).toBe("Fill in: Your problem");
  });

  it("accepts a filled long_text and rejects an empty one", () => {
    const cfg = config([{ id: "notes", label: "Your notes", kind: "long_text", required: true }]);
    expect(validateCapstone(data({ notes: "line one\nline two" }), cfg).valid).toBe(true);
    expect(validateCapstone(data({}), cfg).valid).toBe(false);
  });

  it("accepts http(s) urls and rejects anything else", () => {
    const cfg = config([{ id: "live", label: "Your app link", kind: "url", required: true }]);
    expect(validateCapstone(data({ live: "https://my-app.vercel.app" }), cfg).valid).toBe(true);
    expect(validateCapstone(data({ live: "http://localhost:3000" }), cfg).valid).toBe(true);

    const notAUrl = validateCapstone(data({ live: "my-app" }), cfg);
    expect(notAUrl.valid).toBe(false);
    expect(notAUrl.reason).toContain("Your app link");

    const wrongScheme = validateCapstone(data({ live: "ftp://files.example.com" }), cfg);
    expect(wrongScheme.valid).toBe(false);
    expect(wrongScheme.reason).toContain("http://");
  });

  it("accepts a choice from options and rejects one that isn't", () => {
    const cfg = config([
      { id: "pick", label: "Your pick", kind: "choice", required: true, options: ["A", "B"] },
    ]);
    expect(validateCapstone(data({ pick: "A" }), cfg).valid).toBe(true);

    const bad = validateCapstone(data({ pick: "C" }), cfg);
    expect(bad.valid).toBe(false);
    expect(bad.reason).toContain("Your pick");
  });

  it("accepts a file of an allowed kind", () => {
    const cfg = config([
      { id: "sketch", label: "Your sketch", kind: "file", required: true, accept: ["image"] },
    ]);
    expect(validateCapstone(data({}, { sketch: PNG }), cfg).valid).toBe(true);
  });

  it("rejects a file of the wrong type, naming what IS allowed", () => {
    const cfg = config([
      { id: "sketch", label: "Your sketch", kind: "file", required: true, accept: ["image"] },
    ]);
    const bad = validateCapstone(data({}, { sketch: PDF }), cfg);
    expect(bad.valid).toBe(false);
    expect(bad.reason).toContain("Your sketch");
    expect(bad.reason).toContain("PNG, JPEG, WebP only.");
  });

  it("rejects a required file that's missing entirely", () => {
    const cfg = config([{ id: "sketch", label: "Your sketch", kind: "file", required: true }]);
    expect(validateCapstone(data(), cfg).valid).toBe(false);
  });

  it("accepts a pdf when the field allows image or pdf", () => {
    const cfg = config([
      { id: "design", label: "Your design", kind: "file", required: true, accept: ["image", "pdf"] },
    ]);
    expect(validateCapstone(data({}, { design: PDF }), cfg).valid).toBe(true);
    expect(validateCapstone(data({}, { design: PNG }), cfg).valid).toBe(true);
  });

  it("text_or_file is satisfied by either half", () => {
    const cfg = config([
      { id: "answer", label: "Your answer", kind: "text_or_file", required: true, accept: ["image"] },
    ]);
    expect(validateCapstone(data({ answer: "typed it out" }), cfg).valid).toBe(true);
    expect(validateCapstone(data({}, { answer: PNG }), cfg).valid).toBe(true);

    // Neither → still required.
    expect(validateCapstone(data(), cfg).valid).toBe(false);
  });

  it("text_or_file still rejects a file of the wrong kind", () => {
    const cfg = config([
      { id: "answer", label: "Your answer", kind: "text_or_file", required: true, accept: ["image"] },
    ]);
    const bad = validateCapstone(data({}, { answer: PDF }), cfg);
    expect(bad.valid).toBe(false);
    expect(bad.reason).toContain("PNG, JPEG, WebP only.");
  });

  it("accepts a pasted .md with no MIME type on a text_file field", () => {
    const cfg = config([
      { id: "agents", label: "Your AGENTS.md", kind: "text_or_file", required: true, accept: ["text_file"] },
    ]);
    expect(validateCapstone(data({}, { agents: MD_NO_TYPE }), cfg).valid).toBe(true);
    expect(validateCapstone(data({ agents: "# Pasted instead" }), cfg).valid).toBe(true);
  });

  it("defaults a file field with no accept to images only", () => {
    const cfg = config([{ id: "shot", label: "Your screenshot", kind: "file", required: true }]);
    expect(validateCapstone(data({}, { shot: PNG }), cfg).valid).toBe(true);
    expect(validateCapstone(data({}, { shot: PDF }), cfg).valid).toBe(false);
  });
});

describe("validateCapstone — optional fields", () => {
  it("passes when an optional field is left empty", () => {
    const cfg = config([
      { id: "problem", label: "Your problem", kind: "short_text", required: true },
      { id: "updated", label: "Your updated design", kind: "file", required: false },
    ]);
    expect(validateCapstone(data({ problem: "Buses" }), cfg).valid).toBe(true);
  });

  it("still validates an optional field the student DID fill in", () => {
    const cfg = config([{ id: "live", label: "Your app link", kind: "url", required: false }]);
    expect(validateCapstone(data(), cfg).valid).toBe(true);
    expect(validateCapstone(data({ live: "not-a-url" }), cfg).valid).toBe(false);
  });

  it("rejects an optional file of the wrong kind", () => {
    const cfg = config([
      { id: "updated", label: "Your updated design", kind: "file", required: false, accept: ["image"] },
    ]);
    expect(validateCapstone(data(), cfg).valid).toBe(true);
    expect(validateCapstone(data({}, { updated: PDF }), cfg).valid).toBe(false);
  });
});

describe("validateCapstone — show your thinking", () => {
  const submissionFields: CapstoneField[] = [
    { id: "problem", label: "Your problem", kind: "short_text", required: true },
  ];

  it("a card without thinking passes on the submission alone", () => {
    const cfg = config(submissionFields);
    expect(validateCapstone(data({ problem: "Buses" }), cfg).valid).toBe(true);
  });

  it("a card with thinking requires its fields too", () => {
    const cfg = config(submissionFields, {
      question: "How did you decide?",
      fields: [
        { id: "thinking_why", label: "Why you picked it", kind: "long_text", required: true },
      ],
    });

    const missing = validateCapstone(data({ problem: "Buses" }), cfg);
    expect(missing.valid).toBe(false);
    expect(missing.reason).toBe("Fill in: Why you picked it");

    expect(
      validateCapstone(data({ problem: "Buses", thinking_why: "I asked three people" }), cfg).valid
    ).toBe(true);
  });

  it("reports the submission problem first when both halves are empty", () => {
    const cfg = config(submissionFields, {
      question: "How did you decide?",
      fields: [{ id: "thinking_why", label: "Why you picked it", kind: "long_text", required: true }],
    });
    expect(validateCapstone(data(), cfg).reason).toBe("Fill in: Your problem");
  });
});

describe("validateCapstone — shape tolerance", () => {
  it("survives proof_data with no values/files at all", () => {
    const cfg = config([{ id: "problem", label: "Your problem", kind: "short_text", required: true }]);
    expect(validateCapstone({}, cfg).valid).toBe(false);
  });

  it("passes a card with no fields", () => {
    expect(validateCapstone(data(), config([])).valid).toBe(true);
  });
});

describe("file kind helpers", () => {
  it("parses an accept list and ignores junk", () => {
    expect(parseFileKinds("image,pdf")).toEqual(["image", "pdf"]);
    expect(parseFileKinds(" IMAGE , text_file ")).toEqual(["image", "text_file"]);
    expect(parseFileKinds("image,image")).toEqual(["image"]);
    expect(parseFileKinds("nonsense")).toBeNull();
    expect(parseFileKinds("")).toBeNull();
    expect(parseFileKinds(null)).toBeNull();
  });

  it("matches files by MIME, with a .md extension fallback", () => {
    expect(fileMatchesKinds("a.png", "image/png", ["image"])).toBe(true);
    expect(fileMatchesKinds("a.pdf", "application/pdf", ["image"])).toBe(false);
    expect(fileMatchesKinds("AGENTS.md", "", ["text_file"])).toBe(true);
    expect(fileMatchesKinds("AGENTS.md", "", ["image"])).toBe(false);
    expect(fileMatchesKinds("notes.txt", "text/plain", ["text_file"])).toBe(true);
  });

  it("builds an accept attribute including .md extensions for text files", () => {
    expect(acceptAttributeFor(["image"])).toBe("image/png,image/jpeg,image/webp");
    expect(acceptAttributeFor(["text_file"])).toContain(".md");
    expect(acceptAttributeFor(["image", "pdf"])).toContain("application/pdf");
  });

  it("writes friendly labels and error copy", () => {
    expect(uploadLabelFor(["image"])).toBe("Upload a photo");
    expect(uploadLabelFor(["image", "pdf"])).toBe("Upload a photo or PDF");
    expect(allowedFormatsSentence(["image"])).toBe("PNG, JPEG, WebP only.");
    expect(allowedFormatsSentence(["image", "pdf"])).toBe("PNG, JPEG, WebP or PDF only.");
  });

  it("picks the first uploaded image for the submission thumbnail", () => {
    expect(firstImageUrl({ files: { a: PDF, b: PNG } })).toBe(PNG.url);
    expect(firstImageUrl({ files: { a: PDF } })).toBeNull();
    expect(firstImageUrl({})).toBeNull();
  });
});
