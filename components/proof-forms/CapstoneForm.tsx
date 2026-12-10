"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { redirectAfterSubmit } from "@/lib/submit-redirect";
import {
  CapstoneConfig,
  CapstoneField,
  CapstoneFileValue,
  acceptAttributeFor,
  acceptFor,
  uploadLabelFor,
} from "@/lib/capstone";

const inputClass =
  "w-full bg-white/10 border border-white/20 text-white placeholder:text-white/30 rounded-lg px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent";

export default function CapstoneForm({
  achievementSlug,
  config,
}: {
  achievementSlug: string;
  config: CapstoneConfig;
}) {
  const router = useRouter();

  const hints = config.hints ?? [];
  const examples = config.examples ?? [];
  const submissionFields = config.submission?.fields ?? [];
  const thinkingFields = config.thinking?.fields ?? [];

  // Evidence for later assessment — recorded, never used to block a submission.
  const [hintsRevealed, setHintsRevealed] = useState(0);
  const [exampleOpen, setExampleOpen] = useState(false);
  const [exampleEverOpened, setExampleEverOpened] = useState(false);

  const [values, setValues] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<Record<string, File>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function setValue(id: string, value: string) {
    setValues((prev) => ({ ...prev, [id]: value }));
  }

  function setFile(id: string, file: File | null) {
    setFiles((prev) => {
      const next = { ...prev };
      if (file) next[id] = file;
      else delete next[id];
      return next;
    });
  }

  function openExample() {
    setExampleOpen((open) => !open);
    setExampleEverOpened(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    // Upload whatever the student picked, then submit the URLs alongside the
    // text answers. The server re-checks each file against the field's accept.
    const uploaded: Record<string, CapstoneFileValue> = {};
    for (const [fieldId, file] of Object.entries(files)) {
      const field = [...submissionFields, ...thinkingFields].find((f) => f.id === fieldId);
      if (!field) continue;

      const formData = new FormData();
      formData.append("file", file);
      formData.append("accept", acceptFor(field).join(","));

      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const body = await res.json();
      if (!res.ok) {
        setError(`${field.label}: ${body.error ?? "Upload failed. Try again."}`);
        setLoading(false);
        return;
      }
      uploaded[fieldId] = { url: body.url, name: body.name ?? file.name, type: body.type ?? file.type };
    }

    const res = await fetch("/api/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        achievement_slug: achievementSlug,
        proof_data: {
          values,
          files: uploaded,
          hints_used: hintsRevealed,
          example_opened: exampleEverOpened,
        },
      }),
    });
    const body = await res.json();

    if (!res.ok) {
      setError(body.error ?? "Something broke. Try again.");
      setLoading(false);
      return;
    }

    if (body.status === "pending") {
      router.refresh();
    } else {
      redirectAfterSubmit(router, body.newly_unlocked ?? []);
    }
  }

  function renderField(field: CapstoneField) {
    const kinds = acceptFor(field);
    const chosen = files[field.id];
    const showsText = field.kind !== "file";
    const showsFile = field.kind === "file" || field.kind === "text_or_file";

    return (
      <div key={field.id} className="flex flex-col gap-2">
        <label className="text-sm font-medium text-white/80">
          {field.label}
          {!field.required && <span className="text-white/30 font-normal"> (optional)</span>}
        </label>

        {showsText && field.kind === "choice" ? (
          <select
            value={values[field.id] ?? ""}
            onChange={(e) => setValue(field.id, e.target.value)}
            className={`${inputClass} cursor-pointer`}
          >
            <option value="" disabled>
              Choose one…
            </option>
            {(field.options ?? []).map((opt) => (
              <option key={opt} value={opt} className="bg-slate-900">
                {opt}
              </option>
            ))}
          </select>
        ) : showsText && field.kind === "long_text" ? (
          <textarea
            value={values[field.id] ?? ""}
            onChange={(e) => setValue(field.id, e.target.value)}
            rows={4}
            placeholder={field.placeholder}
            className={`${inputClass} resize-none`}
          />
        ) : showsText && field.kind === "text_or_file" ? (
          <textarea
            value={values[field.id] ?? ""}
            onChange={(e) => setValue(field.id, e.target.value)}
            rows={4}
            placeholder={field.placeholder}
            className={`${inputClass} resize-none`}
          />
        ) : showsText ? (
          <input
            type={field.kind === "url" ? "url" : "text"}
            value={values[field.id] ?? ""}
            onChange={(e) => setValue(field.id, e.target.value)}
            placeholder={field.placeholder}
            className={inputClass}
          />
        ) : null}

        {showsFile && (
          <label
            className="flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm text-white/50 border border-dashed border-white/25 cursor-pointer hover:border-indigo-400/60 hover:text-white/70 transition-colors"
            style={{ background: "rgba(255,255,255,0.04)" }}
          >
            <input
              type="file"
              accept={acceptAttributeFor(kinds)}
              className="hidden"
              onChange={(e) => setFile(field.id, e.target.files?.[0] ?? null)}
            />
            <span className="text-base">📎</span>
            <span className="truncate">
              {chosen
                ? chosen.name
                : field.kind === "text_or_file"
                ? `or ${uploadLabelFor(kinds).toLowerCase()}`
                : uploadLabelFor(kinds)}
            </span>
          </label>
        )}

        {chosen && (
          <button
            type="button"
            onClick={() => setFile(field.id, null)}
            className="self-start text-xs text-white/40 hover:text-white/70 transition-colors"
          >
            Remove file
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      {/* ── Side panel: hints + example ── */}
      {(hints.length > 0 || examples.length > 0) && (
        <div className="lg:col-start-1 lg:row-start-2 flex flex-col gap-4 mb-6 lg:mb-0">
          {hints.length > 0 && (
            <div
              className="rounded-2xl border border-amber-400/30 p-4 flex flex-col gap-3"
              style={{ background: "rgba(30,27,75,0.75)" }}
            >
              <div className="flex items-center gap-2">
                <span
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-base shrink-0"
                  style={{ background: "rgba(251,191,36,0.15)" }}
                >
                  💡
                </span>
                <p className="text-sm font-bold text-white flex-1">Hints</p>
                <span className="text-xs font-bold text-amber-200 bg-amber-500/15 border border-amber-400/25 px-2 py-0.5 rounded-md tabular-nums">
                  {hintsRevealed} / {hints.length}
                </span>
              </div>

              {/* One segment per hint, filled as they're revealed. */}
              <div className="flex gap-1.5">
                {hints.map((_, i) => (
                  <div
                    key={i}
                    className="h-1 flex-1 rounded-full transition-colors"
                    style={{ background: i < hintsRevealed ? "rgb(251,191,36)" : "rgba(255,255,255,0.12)" }}
                  />
                ))}
              </div>

              {hintsRevealed === 0 ? (
                <p className="text-xs text-white/40">Need a hint?</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {hints.slice(0, hintsRevealed).map((hint, i) => (
                    <div
                      key={i}
                      className="flex gap-2.5 rounded-xl p-3"
                      style={{ background: "rgba(0,0,0,0.25)" }}
                    >
                      <span
                        className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold shrink-0 text-amber-950"
                        style={{ background: "rgb(251,191,36)" }}
                      >
                        {i + 1}
                      </span>
                      <p className="text-sm text-white/80 leading-relaxed">{hint}</p>
                    </div>
                  ))}
                </div>
              )}

              {hintsRevealed < hints.length && (
                <button
                  type="button"
                  onClick={() => setHintsRevealed((n) => n + 1)}
                  className="rounded-xl px-4 py-2.5 text-sm font-bold text-amber-200 border border-dashed border-amber-400/40 hover:bg-amber-500/10 transition-colors"
                >
                  Show next hint ↓
                </button>
              )}
            </div>
          )}

          {examples.length > 0 && (
            <div
              className="rounded-2xl border border-white/15 overflow-hidden"
              style={{ background: "rgba(30,27,75,0.75)" }}
            >
              <button
                type="button"
                onClick={openExample}
                className="w-full text-left p-4 flex items-start gap-2 hover:bg-white/5 transition-colors"
              >
                <span
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-base shrink-0"
                  style={{ background: "rgba(255,255,255,0.08)" }}
                >
                  📝
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-white">Example</p>
                  <p className="text-xs text-white/40 mt-0.5">See what a finished answer looks like</p>
                </div>
                <span className={`text-white/30 text-sm transition-transform ${exampleOpen ? "rotate-90" : ""}`}>
                  ›
                </span>
              </button>

              {exampleOpen && (
                <div className="px-4 pb-4 flex flex-col gap-2 border-t border-white/10 pt-3">
                  {examples.map((example, i) => (
                    <p key={i} className="text-sm text-white/70 leading-relaxed whitespace-pre-wrap">
                      {example}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── Main card: the form ── */}
      <div className="lg:col-start-2 lg:row-start-2">
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl p-6 border border-white/15 flex flex-col gap-5"
          style={{ background: "rgba(255,255,255,0.1)", backdropFilter: "blur(20px)" }}
        >
          <div className="flex flex-col gap-1">
            <h2 className="text-xs font-bold text-white/70 uppercase tracking-widest">Your submission</h2>
            {config.submission?.instructions && (
              <p className="text-sm text-white/50 leading-relaxed">{config.submission.instructions}</p>
            )}
          </div>

          {submissionFields.map(renderField)}

          {config.thinking && (
            <>
              <div className="border-t border-white/10" />
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xs font-bold text-white/70 uppercase tracking-widest">
                    🧠 Show your thinking
                  </h2>
                  <span className="text-xs font-bold text-amber-200 border border-amber-400/40 px-2 py-0.5 rounded-full">
                    Required
                  </span>
                </div>
                <p className="text-sm text-white/50 leading-relaxed">{config.thinking.question}</p>
              </div>

              {thinkingFields.map(renderField)}
            </>
          )}

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold rounded-lg px-4 py-3 text-sm transition-colors"
          >
            {loading ? "Submitting…" : "Submit"}
          </button>
        </form>
      </div>
    </>
  );
}
