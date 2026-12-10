"use client";

import {
  CapstoneConfig,
  CapstoneField,
  CapstoneFileValue,
  CapstoneProofData,
  MIME_BY_FILE_KIND,
} from "@/lib/capstone";

// What a student handed in on a capstone card, read back with the card's own
// labels. Falls back gracefully when a field was left empty or the config has
// since changed.
export default function CapstoneEvidence({
  proofData,
  proofConfig,
}: {
  proofData: Record<string, unknown>;
  proofConfig: Record<string, unknown>;
}) {
  const config = proofConfig as unknown as CapstoneConfig;
  const data = proofData as unknown as CapstoneProofData;
  const values = data.values ?? {};
  const files = data.files ?? {};

  const submissionFields = config.submission?.fields ?? [];
  const thinkingFields = config.thinking?.fields ?? [];

  // A field the config no longer knows about still deserves to be shown.
  const knownIds = new Set([...submissionFields, ...thinkingFields].map((f) => f.id));
  const orphanIds = [...Object.keys(values), ...Object.keys(files)].filter((id) => !knownIds.has(id));

  const hintsTotal = config.hints?.length ?? 0;

  return (
    <div className="flex flex-col gap-2 text-xs text-zinc-400">
      {submissionFields.map((field) => (
        <FieldLine key={field.id} field={field} value={values[field.id]} file={files[field.id]} />
      ))}

      {thinkingFields.length > 0 && (
        <>
          <p className="text-zinc-300 font-semibold mt-1">🧠 Show your thinking</p>
          {thinkingFields.map((field) => (
            <FieldLine key={field.id} field={field} value={values[field.id]} file={files[field.id]} />
          ))}
        </>
      )}

      {orphanIds.length > 0 &&
        orphanIds.map((id) => (
          <FieldLine
            key={id}
            field={{ id, label: id, kind: "short_text", required: false }}
            value={values[id]}
            file={files[id]}
          />
        ))}

      <p className="text-zinc-500 mt-1">
        Hints used: {data.hints_used ?? 0} / {hintsTotal} · Example opened:{" "}
        {data.example_opened ? "yes" : "no"}
      </p>
    </div>
  );
}

function FieldLine({
  field,
  value,
  file,
}: {
  field: CapstoneField;
  value: string | undefined;
  file: CapstoneFileValue | undefined;
}) {
  const text = (value ?? "").trim();
  if (!text && !file?.url) {
    return (
      <p>
        <span className="text-zinc-500">{field.label}:</span> <span className="text-zinc-600">—</span>
      </p>
    );
  }

  const isImage = !!file && MIME_BY_FILE_KIND.image.includes(file.type);

  return (
    <div className="flex flex-col gap-1">
      <p className="whitespace-pre-wrap break-words">
        <span className="text-zinc-500">{field.label}:</span> {text || <span className="text-zinc-600">(file only)</span>}
      </p>
      {file?.url &&
        (isImage ? (
          <a href={file.url} target="_blank" rel="noopener noreferrer" className="w-fit">
            <img
              src={file.url}
              alt={file.name}
              className="h-20 rounded-lg border border-zinc-700 cursor-zoom-in"
            />
          </a>
        ) : (
          <a
            href={file.url}
            target="_blank"
            rel="noopener noreferrer"
            className="w-fit text-indigo-400 hover:text-indigo-300 underline"
          >
            📎 {file.name}
          </a>
        ))}
    </div>
  );
}
