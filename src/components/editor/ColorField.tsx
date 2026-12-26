import { SWATCHES } from "@/lib/editor/types";
import { cn } from "@/lib/utils";

export function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (color: string) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
          <span className="uppercase tabular-nums">{value}</span>
          <input
            type="color"
            aria-label={`${label}: color personalizado`}
            value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"}
            onChange={(e) => onChange(e.target.value)}
            className="h-6 w-8 cursor-pointer rounded border border-border bg-transparent p-0"
          />
        </label>
      </div>
      <div className="grid grid-cols-10 gap-1">
        {SWATCHES.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`${label} ${c}`}
            onClick={() => onChange(c)}
            className={cn(
              "aspect-square rounded-full border border-border transition-transform hover:scale-110",
              value.toLowerCase() === c && "ring-2 ring-selection ring-offset-1 ring-offset-card",
            )}
            style={{ background: c }}
          />
        ))}
      </div>
    </div>
  );
}
