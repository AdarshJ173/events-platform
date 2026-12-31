"use client";

import { useEffect, useState } from "react";
import { checkImageFile, IMAGE_RULES, type ImageKind } from "@/lib/validation";
import { EventImage } from "./event-image";

export function ImageField({
  kind,
  currentKey,
  error,
}: {
  kind: ImageKind;
  currentKey?: string;
  error?: string;
}) {
  const rules = IMAGE_RULES[kind];
  const [preview, setPreview] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);

  const shown = problem ?? error;
  const frame = "block h-auto w-full object-cover";
  return (
    <div>
      <label htmlFor={kind} className="mb-1.5 block font-semibold">
        {rules.label}
      </label>
      <div
        className={`mb-2 border-2 ${shown ? "border-alert" : "border-ink"} ${
          preview || currentKey ? "" : "border-dashed"
        }`}
        style={{ aspectRatio: `${rules.width} / ${rules.height}` }}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt={`New ${kind}`}
            className={`${frame} h-full`}
          />
        ) : currentKey ? (
          <EventImage
            kind={kind}
            imageKey={currentKey}
            alt={`Current ${kind}`}
            className={frame}
          />
        ) : (
          <div className="grid h-full place-items-center p-4 text-center text-soft">
            {rules.width} × {rules.height}
          </div>
        )}
      </div>
      <input
        id={kind}
        name={kind}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-invalid={shown ? true : undefined}
        aria-describedby={`${shown ? `${kind}-error ` : ""}${kind}-hint`}
        className="block w-full text-sm file:mr-3 file:min-h-11 file:cursor-pointer file:border-2 file:border-ink file:bg-white file:px-4 file:font-semibold hover:file:bg-ink hover:file:text-white"
        onChange={(event) => {
          const file = event.target.files?.[0];
          const found = file ? checkImageFile(kind, file) : null;
          setProblem(found);
          setPreview(file && !found ? URL.createObjectURL(file) : null);
        }}
      />
      {shown && (
        <p id={`${kind}-error`} className="mt-1.5 font-medium text-alert">
          {shown}
        </p>
      )}
      <p id={`${kind}-hint`} className="mt-1.5 text-sm text-soft">
        JPEG, PNG or WebP, up to {rules.maxLabel}, at least {rules.minWidth} ×{" "}
        {rules.minHeight}. Cropped to fit the frame.
      </p>
    </div>
  );
}
