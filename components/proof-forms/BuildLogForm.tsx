"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { redirectAfterSubmit } from "@/lib/submit-redirect";

const inputClass = "bg-white/10 border border-white/20 text-white placeholder:text-white/30 rounded-lg px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent";

type BuildLogConfig = {
  before_fields?: string[];
  idea_source_options?: string[];
  require_screenshot?: boolean;
  explain?: { template: string };
};

const FIELD_LABELS: Record<string, string> = {
  change: "What do you want to change?",
  idea_source: "Whose idea is it?",
  check_plan: "How will you check it worked?",
};

const IDEA_SOURCE_LABELS: Record<string, string> = { me: "Me", ai: "AI", both: "Both" };
const RESULT_LABELS: Record<string, string> = { matched: "Matched", partly: "Partly matched", didnt_match: "Didn't match" };
const ACTION_LABELS: Record<string, string> = { kept: "Kept it", nudged: "Nudged it", undid: "Undid it" };

export default function BuildLogForm({
  achievementSlug,
  config,
}: {
  achievementSlug: string;
  config: BuildLogConfig;
}) {
  const router = useRouter();
  const beforeFields = config.before_fields ?? ["change", "idea_source", "check_plan"];
  const ideaSourceOptions = config.idea_source_options ?? ["me", "ai", "both"];

  const [loadingBefore, setLoadingBefore] = useState(true);
  const [before, setBefore] = useState<Record<string, string> | null>(null);
  const [beforeValues, setBeforeValues] = useState<Record<string, string>>({});
  const [savingBefore, setSavingBefore] = useState(false);
  const [beforeError, setBeforeError] = useState("");

  const [result, setResult] = useState("");
  const [action, setAction] = useState("");
  const [because, setBecause] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [explainBlanks, setExplainBlanks] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch(`/api/build-log/before?achievement_slug=${encodeURIComponent(achievementSlug)}`)
      .then((r) => r.json())
      .then((body) => {
        setBefore(body.before ?? null);
        setLoadingBefore(false);
      });
  }, [achievementSlug]);

  async function handleSaveBefore(e: React.FormEvent) {
    e.preventDefault();
    setBeforeError("");
    setSavingBefore(true);

    const res = await fetch("/api/build-log/before", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ achievement_slug: achievementSlug, before: beforeValues }),
    });
    const body = await res.json();
    setSavingBefore(false);

    if (!res.ok) {
      setBeforeError(body.error ?? "Something broke. Try again.");
      return;
    }

    setBefore(beforeValues);
  }

  async function handleSubmitAfter(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (config.explain && explainBlanks.some((b) => !b.trim())) {
      setError("Fill in every blank in the Explain section.");
      return;
    }

    setLoading(true);

    let screenshotUrl: string | null = null;
    if (file) {
      const formData = new FormData();
      formData.append("file", file);
      const uploadRes = await fetch("/api/upload", { method: "POST", body: formData });
      const uploadBody = await uploadRes.json();
      if (!uploadRes.ok) {
        setError(uploadBody.error ?? "Upload failed. Try again.");
        setLoading(false);
        return;
      }
      screenshotUrl = uploadBody.url;
    } else if (config.require_screenshot !== false) {
      setError("Screenshot is required.");
      setLoading(false);
      return;
    }

    const proofData: Record<string, unknown> = {
      after: { result, action, because: because.trim() || undefined },
    };
    if (config.explain) {
      const filled = config.explain.template.split("___");
      const answer = filled
        .map((part, i) => (i < explainBlanks.length ? part + explainBlanks[i] : part))
        .join("");
      proofData.explain = { answer, blanks: explainBlanks };
    }

    const res = await fetch("/api/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        achievement_slug: achievementSlug,
        proof_data: proofData,
        screenshot_url: screenshotUrl,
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

  if (loadingBefore) {
    return <p className="text-white/40 text-sm">Loading…</p>;
  }

  // ── Before: not saved yet ──────────────────────────────────────────────
  if (!before) {
    return (
      <form onSubmit={handleSaveBefore} className="flex flex-col gap-4">
        <p className="text-white/50 text-sm">
          Write your plan before you touch anything. Once you save it, it locks — no edits.
        </p>
        {beforeFields.map((field) =>
          field === "idea_source" ? (
            <div key={field} className="flex flex-col gap-1">
              <label className="text-sm font-medium text-white/70">{FIELD_LABELS[field] ?? field}</label>
              <div className="flex gap-2">
                {ideaSourceOptions.map((opt) => (
                  <button
                    type="button"
                    key={opt}
                    onClick={() => setBeforeValues((p) => ({ ...p, idea_source: opt }))}
                    className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold border transition-colors ${
                      beforeValues.idea_source === opt
                        ? "bg-indigo-600 border-indigo-500 text-white"
                        : "bg-white/8 border-white/15 text-white/60 hover:border-white/30"
                    }`}
                  >
                    {IDEA_SOURCE_LABELS[opt] ?? opt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div key={field} className="flex flex-col gap-1">
              <label className="text-sm font-medium text-white/70">{FIELD_LABELS[field] ?? field}</label>
              <textarea
                value={beforeValues[field] ?? ""}
                onChange={(e) => setBeforeValues((p) => ({ ...p, [field]: e.target.value }))}
                rows={2}
                required
                className={`${inputClass} resize-none`}
              />
            </div>
          )
        )}
        {beforeError && <p className="text-red-400 text-sm">{beforeError}</p>}
        <button
          type="submit"
          disabled={savingBefore}
          className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold rounded-lg px-4 py-3 text-sm transition-colors"
        >
          {savingBefore ? "Saving…" : "Save Before (locks it in)"}
        </button>
      </form>
    );
  }

  // ── Before: saved and locked; After is open ─────────────────────────────
  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-xl border border-white/10 p-4" style={{ background: "rgba(255,255,255,0.05)" }}>
        <p className="text-xs font-bold text-white/30 uppercase tracking-widest mb-2">Before (locked)</p>
        <div className="flex flex-col gap-1.5">
          {beforeFields.map((field) => (
            <p key={field} className="text-sm text-white/60">
              <span className="text-white/40">{FIELD_LABELS[field] ?? field}:</span>{" "}
              {field === "idea_source" ? (IDEA_SOURCE_LABELS[before[field]] ?? before[field]) : before[field]}
            </p>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmitAfter} className="flex flex-col gap-4">
        <p className="text-xs font-bold text-white/30 uppercase tracking-widest">After</p>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-white/70">Did it match what you wanted?</label>
          <div className="flex gap-2 flex-wrap">
            {["matched", "partly", "didnt_match"].map((opt) => (
              <button
                type="button"
                key={opt}
                onClick={() => setResult(opt)}
                className={`rounded-lg px-4 py-2 text-sm font-semibold border transition-colors ${
                  result === opt
                    ? "bg-indigo-600 border-indigo-500 text-white"
                    : "bg-white/8 border-white/15 text-white/60 hover:border-white/30"
                }`}
              >
                {RESULT_LABELS[opt]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-white/70">So I…</label>
          <div className="flex gap-2 flex-wrap">
            {["kept", "nudged", "undid"].map((opt) => (
              <button
                type="button"
                key={opt}
                onClick={() => setAction(opt)}
                className={`rounded-lg px-4 py-2 text-sm font-semibold border transition-colors ${
                  action === opt
                    ? "bg-indigo-600 border-indigo-500 text-white"
                    : "bg-white/8 border-white/15 text-white/60 hover:border-white/30"
                }`}
              >
                {ACTION_LABELS[opt]}
              </button>
            ))}
          </div>
        </div>

        {(result === "partly" || result === "didnt_match") && (
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-white/70">Because…</label>
            <textarea
              value={because}
              onChange={(e) => setBecause(e.target.value)}
              rows={2}
              required
              className={`${inputClass} resize-none`}
            />
          </div>
        )}

        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-white/70">Screenshot</label>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="text-sm text-white/60 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-indigo-500/30 file:text-indigo-200 file:font-medium hover:file:bg-indigo-500/50 cursor-pointer"
          />
        </div>

        {config.explain && (
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-white/70">Explain what happened</label>
            <div className="text-sm text-white/70 leading-relaxed flex flex-wrap items-center gap-1">
              {config.explain.template.split("___").map((part, i, arr) => (
                <span key={i} className="flex items-center gap-1">
                  {part}
                  {i < arr.length - 1 && (
                    <input
                      type="text"
                      value={explainBlanks[i] ?? ""}
                      onChange={(e) =>
                        setExplainBlanks((prev) => {
                          const next = [...prev];
                          next[i] = e.target.value;
                          return next;
                        })
                      }
                      className="inline-block w-28 bg-white/10 border-b border-indigo-400 text-white text-sm px-1 py-0.5 outline-none focus:border-indigo-300"
                    />
                  )}
                </span>
              ))}
            </div>
          </div>
        )}

        {error && <p className="text-red-400 text-sm">{error}</p>}
        <button
          type="submit"
          disabled={loading || !result || !action}
          className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold rounded-lg px-4 py-3 text-sm transition-colors"
        >
          {loading ? "Submitting…" : "Submit After"}
        </button>
      </form>
    </div>
  );
}
