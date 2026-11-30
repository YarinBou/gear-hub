"use client";

import { useState } from "react";
import { Check, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

/** Quotes, geresh and dashes don't matter when searching (מטען = מטע"ן, M-16 = M16). */
const normalize = (s: string) => s.toLowerCase().replace(/["'״׳`\-.]/g, "").trim();

const MAX_RESULTS = 8;

type Option = { id: string; name: string };

/**
 * A free-text search box over a native dropdown (like SoldierSelect, for any list such as
 * equipment types). Typing shows matching options to tap; the dropdown narrows too.
 * Every word typed must appear in the option's name.
 */
export function SearchSelect({
  options,
  placeholder = "בחירה…",
  searchPlaceholder = "חיפוש…",
  value,
  defaultValue,
  onValueChange,
  ...props
}: Omit<React.ComponentProps<typeof Select>, "children" | "value" | "defaultValue" | "onChange"> & {
  options: Option[];
  /** Shown as a disabled first option when nothing is chosen yet. */
  placeholder?: string;
  searchPlaceholder?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (id: string) => void;
}) {
  const [inner, setInner] = useState(defaultValue ?? "");
  const current = value ?? inner;
  const [query, setQuery] = useState("");

  const choose = (id: string) => {
    if (value === undefined) setInner(id);
    onValueChange?.(id);
  };

  const words = normalize(query).split(/\s+/).filter(Boolean);
  const found = words.length ? options.filter((o) => words.every((w) => normalize(o.name).includes(w))) : options;
  // The dropdown narrows with the search, but always keeps the current choice.
  const listed = words.length ? options.filter((o) => o.id === current || found.includes(o)) : options;

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <Search className="text-muted-foreground pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2" />
        <Input
          type="search"
          inputMode="search"
          autoComplete="off"
          enterKeyHint="done"
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          value={query}
          disabled={props.disabled}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            // Enter picks the only match instead of submitting the form.
            if (e.key !== "Enter") return;
            e.preventDefault();
            if (words.length && found.length === 1) {
              choose(found[0].id);
              setQuery("");
            }
          }}
          className="ps-9"
        />
      </div>

      {words.length > 0 && (
        <ul aria-label="תוצאות חיפוש" className="bg-card max-h-72 overflow-y-auto rounded-md border">
          {found.length === 0 ? (
            <li className="text-muted-foreground px-3 py-2 text-sm">לא נמצאו תוצאות</li>
          ) : (
            found.slice(0, MAX_RESULTS).map((o) => (
              <li key={o.id}>
                <button
                  type="button"
                  className={cn(
                    "hover:bg-accent flex min-h-11 w-full items-center gap-2 px-3 text-start text-sm",
                    o.id === current && "bg-primary/5 font-medium",
                  )}
                  onClick={() => {
                    choose(o.id);
                    setQuery("");
                  }}
                >
                  <span className="min-w-0 flex-1 truncate">{o.name}</span>
                  {o.id === current && <Check className="text-primary size-4 shrink-0" />}
                </button>
              </li>
            ))
          )}
          {found.length > MAX_RESULTS && (
            <li className="text-muted-foreground border-t px-3 py-2 text-xs">
              ועוד {found.length - MAX_RESULTS} — אפשר לחדד את החיפוש או לבחור מהרשימה
            </li>
          )}
        </ul>
      )}

      <Select value={current} onChange={(e) => choose(e.target.value)} {...props}>
        {!current && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {listed.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </Select>
    </div>
  );
}
