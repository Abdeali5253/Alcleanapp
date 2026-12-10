import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, Search } from "lucide-react";

interface SearchableCitySelectProps {
  cities: string[];
  value: string;
  onChange: (city: string) => void;
  loading?: boolean;
}

function normalizedCity(value: string): string {
  return value.trim().toLocaleLowerCase();
}

export function uniqueDeliveryCities(cities: string[]): string[] {
  const exactKarachi = cities.find((city) => normalizedCity(city) === "karachi");
  const seen = new Set<string>();
  return cities.filter((city) => {
    const normalized = normalizedCity(city);
    if (!normalized || seen.has(normalized)) return false;
    if (exactKarachi && /\bkarachi\b/.test(normalized) && normalized !== "karachi") {
      return false;
    }
    seen.add(normalized);
    return true;
  });
}

export function findExactCity(cities: string[], search: string): string | undefined {
  const wanted = normalizedCity(search);
  return cities.find((city) => normalizedCity(city) === wanted);
}

export function SearchableCitySelect({
  cities,
  value,
  onChange,
  loading = false,
}: SearchableCitySelectProps) {
  const listId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState(value);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const availableCities = useMemo(() => uniqueDeliveryCities(cities), [cities]);

  const matches = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    const filtered = term
      ? availableCities.filter((city) => city.toLocaleLowerCase().includes(term))
      : availableCities;
    return filtered.slice(0, 60);
  }, [availableCities, search]);

  useEffect(() => setSearch(value), [value]);
  useEffect(() => setActiveIndex(0), [search]);
  useEffect(() => {
    if (!open) return;
    const closeFromOutside = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeFromOutside, true);
    return () => document.removeEventListener("pointerdown", closeFromOutside, true);
  }, [open]);

  const selectCity = (city: string) => {
    setSearch(city);
    onChange(city);
    setOpen(false);
    inputRef.current?.blur();
  };

  return (
    <div ref={containerRef} className="relative">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-gray-400"
        size={18}
      />
      <input
        ref={inputRef}
        id="city"
        role="combobox"
        aria-autocomplete="list"
        aria-controls={listId}
        aria-expanded={open}
        aria-activedescendant={open && matches[activeIndex] ? `${listId}-${activeIndex}` : undefined}
        autoComplete="off"
        value={search}
        disabled={loading}
        placeholder={loading ? "Loading cities…" : "Search and select your city"}
        className="mt-1 h-11 w-full rounded-md border border-gray-300 bg-white pl-10 pr-3 outline-none focus:border-[var(--brand-primary)] focus:ring-1 focus:ring-[var(--brand-primary)] disabled:bg-gray-50"
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          const nextSearch = event.target.value;
          const exactCity = findExactCity(availableCities, nextSearch);
          setSearch(nextSearch);
          if (exactCity) onChange(exactCity);
          else if (value) onChange("");
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
            setActiveIndex((index) => Math.min(index + 1, Math.max(matches.length - 1, 0)));
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActiveIndex((index) => Math.max(index - 1, 0));
          } else if (event.key === "Enter" && open && matches[activeIndex]) {
            event.preventDefault();
            selectCity(matches[activeIndex]);
          } else if (event.key === "Escape") {
            setOpen(false);
          }
        }}
      />

      {open && !loading && (
        <div
          id={listId}
          role="listbox"
          className="absolute z-30 mt-1 max-h-56 w-full touch-pan-y overflow-y-auto overscroll-contain rounded-xl border bg-white p-1 shadow-lg [-webkit-overflow-scrolling:touch]"
          onTouchMove={(event) => event.stopPropagation()}
          onWheel={(event) => event.stopPropagation()}
        >
          {matches.length ? (
            matches.map((city, index) => (
              <button
                id={`${listId}-${index}`}
                key={city}
                type="button"
                role="option"
                aria-selected={city === value}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm ${
                  index === activeIndex ? "bg-[var(--brand-soft)]" : "hover:bg-gray-50"
                }`}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => selectCity(city)}
              >
                <span>{city}</span>
                {city === value && <Check size={17} className="text-[var(--brand-primary)]" />}
              </button>
            ))
          ) : (
            <p className="px-3 py-4 text-center text-sm text-gray-500">
              No delivery city matches “{search}”.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
