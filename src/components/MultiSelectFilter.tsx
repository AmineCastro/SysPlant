import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Check, Search, X } from 'lucide-react';

export interface MultiSelectOption {
  value: string;
  label: string;
  sublabel?: string;
  italic?: boolean;
}

interface MultiSelectFilterProps {
  label?: string;
  options: MultiSelectOption[];
  selected: string[];
  onChange: (next: string[]) => void;
  allLabel?: string;
  searchPlaceholder?: string;
  className?: string;
  align?: 'left' | 'right';
}

export const MultiSelectFilter: React.FC<MultiSelectFilterProps> = ({
  label,
  options,
  selected,
  onChange,
  allLabel = 'Tous',
  searchPlaceholder = 'Rechercher...',
  className = '',
  align = 'left',
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (open && options.length > 5) {
      setTimeout(() => searchInputRef.current?.focus(), 0);
    }
    if (!open) setQuery('');
  }, [open, options.length]);

  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.sublabel && opt.sublabel.toLowerCase().includes(q))
    );
  }, [options, query]);

  const labelByValue = useMemo(() => {
    const m = new Map<string, string>();
    for (const o of options) m.set(o.value, o.label);
    return m;
  }, [options]);

  const triggerText = useMemo(() => {
    if (selected.length === 0) return `${allLabel} (${options.length})`;
    if (selected.length === 1) return labelByValue.get(selected[0]) || selected[0];
    return `${selected.length} sélectionnés`;
  }, [selected, allLabel, options.length, labelByValue]);

  const toggleValue = (val: string) => {
    if (selectedSet.has(val)) {
      onChange(selected.filter((v) => v !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  const selectAllVisible = () => {
    const next = new Set(selected);
    for (const opt of filteredOptions) next.add(opt.value);
    onChange(Array.from(next));
  };

  const clearSelection = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    onChange([]);
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label && (
        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
          {label}
        </label>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center justify-between gap-1.5 px-2.5 py-1.5 text-xs rounded-lg border transition-colors text-left ${
          selected.length > 0
            ? 'bg-teal-50/70 border-teal-400 text-teal-950 font-semibold'
            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
        } ${open ? 'ring-1 ring-slate-400 border-slate-400' : ''}`}
      >
        <span className="truncate min-w-0 flex-1">{triggerText}</span>
        <span className="flex items-center gap-1 shrink-0">
          {selected.length > 0 && (
            <span
              role="button"
              tabIndex={0}
              onClick={clearSelection}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') clearSelection();
              }}
              title="Effacer la sélection"
              className="p-0.5 rounded hover:bg-teal-200/60 text-teal-800"
            >
              <X className="w-3 h-3" />
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </span>
      </button>

      {open && (
        <div
          className={`absolute z-40 mt-1 w-full min-w-[240px] max-w-[320px] bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {options.length > 5 && (
            <div className="p-2 border-b border-slate-100">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full pl-7 pr-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded focus:outline-hidden focus:border-slate-400"
                />
              </div>
            </div>
          )}

          <div className="px-2.5 py-1.5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between text-[10px] font-bold">
            <button
              type="button"
              onClick={selectAllVisible}
              className="text-teal-700 hover:text-teal-900 hover:underline"
            >
              Tout sélectionner{query.trim() ? ` (${filteredOptions.length})` : ''}
            </button>
            <button
              type="button"
              onClick={() => clearSelection()}
              disabled={selected.length === 0}
              className="text-slate-500 hover:text-slate-800 hover:underline disabled:opacity-40 disabled:no-underline"
            >
              Effacer ({selected.length})
            </button>
          </div>

          <div className="max-h-60 overflow-y-auto py-1">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-slate-400">
                Aucun résultat
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const checked = selectedSet.has(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleValue(opt.value)}
                    className={`w-full flex items-start gap-2 px-2.5 py-1.5 text-left text-xs transition-colors ${
                      checked
                        ? 'bg-teal-50/80 text-teal-950 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`mt-0.5 w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                        checked
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-white border-slate-300'
                      }`}
                    >
                      {checked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate ${opt.italic ? 'italic' : ''}`}>
                        {opt.label}
                      </span>
                      {opt.sublabel && (
                        <span className="block text-[10px] font-normal text-slate-500 truncate">
                          {opt.sublabel}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
