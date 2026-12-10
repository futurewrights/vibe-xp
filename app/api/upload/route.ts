import { createServerClient } from "@/lib/supabase-server";
import { createAuthClient } from "@/lib/supabase-auth";
import {
  DEFAULT_ACCEPT,
  allowedFormatsSentence,
  fileMatchesKinds,
  parseFileKinds,
} from "@/lib/capstone";
import { NextResponse } from "next/server";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(request: Request) {
  const authClient = await createAuthClient();
  const { data: { user } } = await authClient.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json({ error: "No file provided." }, { status: 400 });
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "File too large. Max 5 MB." }, { status: 400 });
  }

  // Callers may pass `accept=image,pdf` to widen what's allowed. The server
  // resolves those names to MIME types itself — it never trusts a raw type list
  // from the client. With no `accept` field the behaviour is unchanged (images
  // only), so every existing form keeps working.
  const kinds = parseFileKinds(formData.get("accept") as string | null) ?? DEFAULT_ACCEPT;

  if (!fileMatchesKinds(file.name ?? "", file.type, kinds)) {
    return NextResponse.json({ error: allowedFormatsSentence(kinds) }, { status: 400 });
  }

  const ext = file.name.split(".").pop() ?? "png";
  const path = `${user.id}/${Date.now()}.${ext}`;

  // Browsers often send an empty type for .md, and Supabase needs something.
  const contentType = file.type || "text/markdown";

  const supabase = createServerClient();
  const { error } = await supabase.storage
    .from("screenshots")
    .upload(path, file, { contentType, upsert: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const { data: { publicUrl } } = supabase.storage
    .from("screenshots")
    .getPublicUrl(path);

  // `name`/`type` are additive — existing callers only read `url`.
  return NextResponse.json({ url: publicUrl, name: file.name, type: contentType });
}
