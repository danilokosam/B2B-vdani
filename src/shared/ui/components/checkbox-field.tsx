import type { ComponentProps } from "react";

type CheckboxFieldProps = Omit<ComponentProps<"input">, "type" | "id" | "name"> & {
  readonly name: string;
  readonly label: string;
  readonly id?: string;
};

/** Native checkbox with its label; submits "on" when checked and nothing otherwise. */
export function CheckboxField({ name, label, id, ...props }: CheckboxFieldProps) {
  const inputId = id ?? name;
  return (
    <label htmlFor={inputId} className="flex items-center gap-2 text-sm">
      <input id={inputId} name={name} type="checkbox" className="size-4" {...props} />
      {label}
    </label>
  );
}
