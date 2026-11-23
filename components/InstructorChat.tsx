"use client";

import { useState, useEffect, useRef, useCallback } from "react";

type InstructorMessage = {
  id: string;
  sender: "instructor" | "student";
  content: string | null;
  file_url: string | null;
  file_name: string | null;
  file_type: string | null;
  created_at: string;
};

// Build with AI's equivalent of TeamChat's "Instructor" tab — there's no
// team here, so no team tab, no /api/chat, no teamId prop. Same
// /api/messages endpoint underneath (it was always student/cohort-scoped,
// never team-scoped).
const SLOW_POLL_MS = 20000;

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

async function forceDownload(url: string, name: string) {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
  } catch {
    window.open(url, "_blank");
  }
}

export default function InstructorChat() {
  const [thread, setThread] = useState<InstructorMessage[]>([]);
  const [collapsed, setCollapsed] = useState(true);
  const [lastSeen, setLastSeen] = useState<number | null>(null);

  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<string | null>(null);

  const listRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const atBottomRef = useRef(true);

  const fetchThread = useCallback(async () => {
    const res = await fetch("/api/messages");
    if (res.ok) {
      const { messages } = await res.json();
      setThread(messages);
      setLastSeen((prev) => (prev === null ? messages.length : prev));
    }
  }, []);

  useEffect(() => {
    fetchThread();
    const id = setInterval(fetchThread, collapsed ? SLOW_POLL_MS : 4000);
    return () => clearInterval(id);
  }, [fetchThread, collapsed]);

  useEffect(() => {
    if (!collapsed && atBottomRef.current && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [thread, collapsed]);

  function onScroll() {
    const el = listRef.current;
    if (!el) return;
    atBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }

  function handleToggle() {
    if (collapsed) {
      setLastSeen(thread.length);
      atBottomRef.current = true;
    }
    setCollapsed((c) => !c);
  }

  async function sendText() {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setText("");
    await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: trimmed }),
    });
    setSending(false);
    atBottomRef.current = true;
    fetchThread();
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploading(true);

    const fd = new FormData();
    fd.append("file", file);
    const uploadRes = await fetch("/api/chat/upload", { method: "POST", body: fd });
    const uploadBody = await uploadRes.json();

    if (!uploadRes.ok) {
      setUploadError(uploadBody.error ?? "Upload failed.");
      setUploading(false);
      e.target.value = "";
      return;
    }

    await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ file_url: uploadBody.url, file_name: uploadBody.name, file_type: uploadBody.type }),
    });

    setUploading(false);
    e.target.value = "";
    atBottomRef.current = true;
    fetchThread();
  }

  const busy = sending || uploading;
  const unread = collapsed ? Math.max(0, thread.length - (lastSeen ?? thread.length)) : 0;

  return (
    <>
      <div className="flex flex-col items-end gap-3 pointer-events-none">
        {!collapsed && (
          <div
            className="w-[300px] rounded-2xl border overflow-hidden flex flex-col animate-fade-up pointer-events-auto"
            style={{
              background: "rgba(15,13,40,0.95)",
              borderColor: "rgba(99,102,241,0.2)",
              height: "480px",
              maxHeight: "calc(100vh - 120px)",
              boxShadow: "0 20px 60px rgba(0,0,0,0.5)",
            }}
          >
            <div className="shrink-0 flex items-center justify-center py-3 border-b" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
              <span className="text-xs font-semibold text-white/90">📢 Instructor</span>
            </div>

            <div ref={listRef} onScroll={onScroll} className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-3">
              {thread.length === 0 ? (
                <div className="flex-1 flex items-center justify-center py-12">
                  <p className="text-xs text-white/20 text-center leading-relaxed">
                    No messages yet.<br />Say hi to your instructor, or check back during class!
                  </p>
                </div>
              ) : (
                thread.map((m) => {
                  const isImage = m.file_type?.startsWith("image/");
                  const isMine = m.sender === "student";
                  return (
                    <div key={m.id} className={`flex flex-col gap-1 ${isMine ? "items-end" : "items-start"}`}>
                      <div className="flex items-center gap-1.5 px-1">
                        {!isMine && <span className="text-xs font-semibold text-amber-300/80">📢 Instructor</span>}
                        <span className="text-xs text-white/25">{formatTime(m.created_at)}</span>
                      </div>
                      <div
                        className={`max-w-[88%] rounded-2xl px-3 py-2 flex flex-col gap-2 ${isMine ? "rounded-tr-sm" : "rounded-tl-sm"}`}
                        style={isMine
                          ? { background: "rgba(99,102,241,0.3)" }
                          : { background: "rgba(251,191,36,0.1)", border: "1px solid rgba(251,191,36,0.2)" }
                        }
                      >
                        {m.content && (
                          <p className="text-sm text-white/90 whitespace-pre-wrap break-words leading-relaxed">
                            {m.content}
                          </p>
                        )}
                        {m.file_url && isImage && (
                          <div className="flex flex-col gap-1.5">
                            <img
                              src={m.file_url}
                              alt={m.file_name ?? "image"}
                              className="max-w-full rounded-xl cursor-zoom-in object-contain"
                              style={{ maxHeight: "180px", background: "rgba(0,0,0,0.2)" }}
                              onClick={() => setLightbox(m.file_url!)}
                            />
                            <button
                              onClick={() => forceDownload(m.file_url!, m.file_name ?? "image")}
                              className={`text-xs text-left flex items-center gap-1 transition-colors ${isMine ? "text-indigo-300/70 hover:text-indigo-300" : "text-amber-300/60 hover:text-amber-300"}`}
                            >
                              ↓ {m.file_name ?? "Download"}
                            </button>
                          </div>
                        )}
                        {m.file_url && !isImage && (
                          <div className="flex items-center gap-2.5 py-0.5">
                            <span className="text-xl shrink-0">📎</span>
                            <div className="flex flex-col gap-0.5 min-w-0">
                              <span className="text-xs font-medium text-white/80 truncate" style={{ maxWidth: "160px" }} title={m.file_name ?? undefined}>
                                {m.file_name ?? "File"}
                              </span>
                              <button
                                onClick={() => forceDownload(m.file_url!, m.file_name ?? "file")}
                                className={`text-xs text-left transition-colors ${isMine ? "text-indigo-300/70 hover:text-indigo-300" : "text-amber-300/60 hover:text-amber-300"}`}
                              >
                                Download
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {uploadError && (
              <div className="px-4 py-2 shrink-0 flex items-center justify-between" style={{ background: "rgba(255,50,50,0.08)", borderTop: "1px solid rgba(255,50,50,0.2)" }}>
                <span className="text-xs text-rose-400">{uploadError}</span>
                <button onClick={() => setUploadError(null)} className="text-rose-600 hover:text-rose-400 text-base ml-2 leading-none">×</button>
              </div>
            )}

            <div className="shrink-0 px-3 py-3 border-t" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
              <div className="flex gap-2 items-end">
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendText(); } }}
                  placeholder="Message instructor…"
                  rows={1}
                  className="flex-1 resize-none rounded-xl px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-amber-500/50 text-white/90 placeholder-white/20"
                  style={{ background: "rgba(255,255,255,0.06)", maxHeight: "80px" }}
                />
                <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif,application/pdf" className="hidden" onChange={handleFileChange} />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={busy}
                  title="Attach file"
                  className="shrink-0 w-9 h-9 flex items-center justify-center rounded-xl hover:bg-white/10 transition-colors disabled:opacity-40"
                  style={{ background: "rgba(255,255,255,0.06)" }}
                >
                  {uploading ? <span className="text-xs text-white/40">…</span> : <span className="text-base">📎</span>}
                </button>
                <button
                  onClick={sendText}
                  disabled={!text.trim() || busy}
                  title="Send (Enter)"
                  className="shrink-0 w-9 h-9 flex items-center justify-center rounded-xl transition-all disabled:opacity-30"
                  style={{ background: text.trim() && !busy ? "rgba(251,191,36,0.5)" : "rgba(255,255,255,0.06)" }}
                >
                  <span className="text-base leading-none">↑</span>
                </button>
              </div>
              <p className="text-xs text-white/15 mt-1.5 px-1">Enter to send · Shift+Enter for new line</p>
            </div>
          </div>
        )}

        <div className="relative pointer-events-auto">
          <button
            onClick={handleToggle}
            title={collapsed ? "Open chat" : "Close chat"}
            className="w-14 h-14 rounded-full flex items-center justify-center transition-all hover:scale-105 active:scale-95"
            style={{
              background: "linear-gradient(135deg, rgba(99,102,241,0.95), rgba(139,92,246,0.95))",
              boxShadow: "0 8px 32px rgba(99,102,241,0.45)",
            }}
          >
            <span className="text-xl leading-none">{collapsed ? "💬" : "✕"}</span>
          </button>
          {unread > 0 && (
            <span
              className="absolute -top-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold text-white"
              style={{ background: "rgb(239,68,68)" }}
            >
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </div>
      </div>

      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-6 cursor-zoom-out"
          style={{ background: "rgba(0,0,0,0.92)" }}
          onClick={() => setLightbox(null)}
        >
          <img src={lightbox} alt="Preview" className="max-w-full max-h-full rounded-2xl object-contain" onClick={(e) => e.stopPropagation()} />
          <div className="absolute top-5 right-5 flex items-center gap-3">
            <button
              onClick={(e) => { e.stopPropagation(); forceDownload(lightbox, "image"); }}
              className="text-white/50 hover:text-white text-sm px-3 py-1.5 rounded-xl transition-colors"
              style={{ background: "rgba(255,255,255,0.1)" }}
            >
              ↓ Download
            </button>
            <button onClick={() => setLightbox(null)} className="text-white/50 hover:text-white text-2xl leading-none transition-colors">×</button>
          </div>
        </div>
      )}
    </>
  );
}
