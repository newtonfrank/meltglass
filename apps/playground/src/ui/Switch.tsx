import { useId } from 'react';

/** A row of choices where one is always on. */
export function Switch<T extends string>({ label, options, value, onChange }: {
  label: string; options: readonly (readonly [value: T, text: string])[]; value: NoInfer<T>; onChange(next: NoInfer<T>): void;
}) {
  const name = useId();
  return (
    <fieldset className="switch">
      <legend className="visually-hidden">{label}</legend>
      {options.map(([option, text]) => (
        <label key={option}>
          <input type="radio" name={name} checked={value === option} onChange={() => onChange(option)} />
          <span>{text}</span>
        </label>
      ))}
    </fieldset>
  );
}
