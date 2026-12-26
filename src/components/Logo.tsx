import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-8 shrink-0", className)}>
      <rect width="32" height="32" rx="8" className="fill-foreground" />
      <circle cx="13" cy="14" r="7" className="fill-brand" />
      <rect x="15" y="15" width="10" height="10" rx="2" className="fill-sun" />
    </svg>
  );
}

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span
        className={cn(
          "font-display text-lg font-bold tracking-tight text-foreground",
          compact && "hidden sm:inline",
        )}
      >
        Creative Studio
      </span>
    </span>
  );
}
