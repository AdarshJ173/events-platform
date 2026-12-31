import type { ComponentProps, ReactNode } from "react";

type FieldProps = {
  name: string;
  label: string;
  hint?: ReactNode;
  error?: string;
};

const describedBy = ({ name, hint, error }: FieldProps) =>
  [error && `${name}-error`, hint && `${name}-hint`].filter(Boolean).join(" ") ||
  undefined;

/** Attributes tying a control to its label, hint and error. */
const controlProps = (field: FieldProps) => ({
  id: field.name,
  name: field.name,
  "aria-invalid": field.error ? true : undefined,
  "aria-describedby": describedBy(field),
});

function FieldShell({
  children,
  ...field
}: FieldProps & { children: ReactNode }) {
  const { name, label, hint, error } = field;
  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block font-semibold">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${name}-error`} className="mt-1.5 font-medium text-alert">
          {error}
        </p>
      )}
      {hint && (
        <p id={`${name}-hint`} className="mt-1.5 text-sm text-soft">
          {hint}
        </p>
      )}
    </div>
  );
}

export function TextField({
  name,
  label,
  hint,
  error,
  ...input
}: FieldProps & ComponentProps<"input">) {
  const field = { name, label, hint, error };
  return (
    <FieldShell {...field}>
      <input className="input" {...input} {...controlProps(field)} />
    </FieldShell>
  );
}

export function TextArea({
  name,
  label,
  hint,
  error,
  ...input
}: FieldProps & ComponentProps<"textarea">) {
  const field = { name, label, hint, error };
  return (
    <FieldShell {...field}>
      <textarea className="input" {...input} {...controlProps(field)} />
    </FieldShell>
  );
}

export function SelectField({
  name,
  label,
  hint,
  error,
  children,
  ...input
}: FieldProps & ComponentProps<"select">) {
  const field = { name, label, hint, error };
  return (
    <FieldShell {...field}>
      <select className="input" {...input} {...controlProps(field)}>
        {children}
      </select>
    </FieldShell>
  );
}

export function FormMessage({ children }: { children?: ReactNode }) {
  return (
    <div role="alert">
      {children && (
        <p className="border-l-4 border-alert pl-3 font-medium text-alert">
          {children}
        </p>
      )}
    </div>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="bg-ink px-4 py-3 font-medium text-white">
      {children}
    </p>
  );
}
