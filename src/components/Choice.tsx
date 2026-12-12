// Row of big tap-friendly buttons for picking one value (type, source, branch).
export function Choice<T extends string>({
  options,
  value,
  onChange,
  cols = 2,
}: {
  options: { value: T; label: string }[];
  value: T | '';
  onChange: (v: T) => void;
  cols?: 2 | 3;
}) {
  return (
    <div role="radiogroup" className={`grid gap-2 ${cols === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-12 rounded-lg border px-2 py-2 text-base font-medium ${
            value === o.value ? 'border-blue-700 bg-blue-700 text-white' : 'border-slate-300 bg-white text-slate-800'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
