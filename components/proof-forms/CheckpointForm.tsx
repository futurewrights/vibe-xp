"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { redirectAfterSubmit } from "@/lib/submit-redirect";
import { CheckpointConfig } from "@/lib/checkpoint-xp";

const inputClass = "bg-white/10 border border-white/20 text-white placeholder:text-white/30 rounded-lg px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent";

const RESULT_LABELS: Record<string, string> = { yes: "Yes", partly: "Partly", no: "No" };

export default function CheckpointForm({
  achievementSlug,
  config,
}: {
  achievementSlug: string;
  config: CheckpointConfig;
}) {
  const router = useRouter();

  const [showResult, setShowResult] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [answers, setAnswers] = useState<string[]>(Array(config.explain?.questions?.length ?? 0).fill(""));
  const [task, setTask] = useState("");
  const [plan, setPlan] = useState("");
  const [changeResult, setChangeResult] = useState("");
  const [tested, setTested] = useState("");
  const [extraChanges, setExtraChanges] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const requireScreenshot = config.show?.require_screenshot !== false;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!showResult) {
      setError("Fill in Show — does it meet your requirement?");
      return;
    }
    if (requireScreenshot && !file) {
      setError("Screenshot is required for Show.");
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
    }

    const proofData = {
      show: { result: showResult },
      explain: { answers },
      change: { task, plan, result: changeResult, tested },
      extra_changes: extraChanges.trim() || undefined,
    };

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

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      {/* ── Show ── */}
      <div className="flex flex-col gap-3">
        <p className="text-xs font-bold text-white/30 uppercase tracking-widest">Show</p>
        <label className="text-sm font-medium text-white/70">{config.show?.prompt ?? "Does it meet your requirement?"}</label>
        <div className="flex gap-2 flex-wrap">
          {(config.show?.options ?? ["yes", "partly", "no"]).map((opt) => (
            <button
              type="button"
              key={opt}
              onClick={() => setShowResult(opt)}
              className={`rounded-lg px-4 py-2 text-sm font-semibold border transition-colors ${
                showResult === opt
                  ? "bg-indigo-600 border-indigo-500 text-white"
                  : "bg-white/8 border-white/15 text-white/60 hover:border-white/30"
              }`}
            >
              {RESULT_LABELS[opt] ?? opt}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-white/70">
            Screenshot {!requireScreenshot && <span className="text-white/40 font-normal">(optional)</span>}
          </label>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="text-sm text-white/60 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-indigo-500/30 file:text-indigo-200 file:font-medium hover:file:bg-indigo-500/50 cursor-pointer"
          />
        </div>
      </div>

      {/* ── Explain ── */}
      {(config.explain?.questions?.length ?? 0) > 0 && (
        <div className="flex flex-col gap-3">
          <p className="text-xs font-bold text-white/30 uppercase tracking-widest">Explain</p>
          {config.explain.questions.map((q, i) => (
            <div key={i} className="flex flex-col gap-1">
              <label className="text-sm font-medium text-white/70">{q}</label>
              <textarea
                value={answers[i] ?? ""}
                onChange={(e) =>
                  setAnswers((prev) => {
                    const next = [...prev];
                    next[i] = e.target.value;
                    return next;
                  })
                }
                rows={2}
                className={`${inputClass} resize-none`}
              />
            </div>
          ))}
        </div>
      )}

      {/* ── Change ── */}
      {(config.change?.tasks?.length ?? 0) > 0 && (
        <div className="flex flex-col gap-3">
          <p className="text-xs font-bold text-white/30 uppercase tracking-widest">Change</p>
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-white/70">{config.change?.task_label ?? "Pick one"}</label>
            <div className="flex flex-col gap-2">
              {config.change.tasks.map((t) => (
                <button
                  type="button"
                  key={t}
                  onClick={() => setTask(t)}
                  className={`text-left rounded-lg px-4 py-2 text-sm border transition-colors ${
                    task === t
                      ? "bg-indigo-600 border-indigo-500 text-white"
                      : "bg-white/8 border-white/15 text-white/60 hover:border-white/30"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-white/70">I&apos;ll change ___ and check by ___</label>
            <textarea value={plan} onChange={(e) => setPlan(e.target.value)} rows={2} className={`${inputClass} resize-none`} />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-white/70">Result</label>
            <div className="flex gap-2 flex-wrap">
              {["matched", "partly", "didnt_match"].map((opt) => (
                <button
                  type="button"
                  key={opt}
                  onClick={() => setChangeResult(opt)}
                  className={`rounded-lg px-4 py-2 text-sm font-semibold border transition-colors ${
                    changeResult === opt
                      ? "bg-indigo-600 border-indigo-500 text-white"
                      : "bg-white/8 border-white/15 text-white/60 hover:border-white/30"
                  }`}
                >
                  {opt === "matched" ? "Matched" : opt === "partly" ? "Partly" : "Didn't match"}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-white/70">How did you test it?</label>
            <textarea value={tested} onChange={(e) => setTested(e.target.value)} rows={2} className={`${inputClass} resize-none`} />
          </div>
        </div>
      )}

      {/* ── Extra changes (unscored) ── */}
      {config.allow_extra_changes && (
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-white/70">
            Anything else you changed? <span className="text-white/40 font-normal">(not scored)</span>
          </label>
          <textarea value={extraChanges} onChange={(e) => setExtraChanges(e.target.value)} rows={2} className={`${inputClass} resize-none`} />
        </div>
      )}

      {error && <p className="text-red-400 text-sm">{error}</p>}
      <button
        type="submit"
        disabled={loading}
        className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold rounded-lg px-4 py-3 text-sm transition-colors"
      >
        {loading ? "Submitting…" : "Submit Checkpoint"}
      </button>
    </form>
  );
}
