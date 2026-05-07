"use client";

import type { Store } from "@/lib/store";

type Props = {
  stores: Store[];
  selectedId: string | null;
  onSelect: (id: string) => void;
};

export default function StoreList({ stores, selectedId, onSelect }: Props) {
  if (stores.length === 0) {
    return (
      <div className="p-6 text-center text-sm text-zinc-500">
        Inga butiker matchar din sökning.
      </div>
    );
  }
  return (
    <ul className="divide-y divide-zinc-100">
      {stores.map((s) => {
        const isSelected = s.id === selectedId;
        return (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => onSelect(s.id)}
              aria-pressed={isSelected}
              className={[
                "block w-full px-4 py-3 text-left transition",
                isSelected
                  ? "bg-blue-50 ring-1 ring-inset ring-blue-300"
                  : "hover:bg-zinc-50",
              ].join(" ")}
            >
              <div className="text-sm font-medium text-zinc-900">{s.name}</div>
              <div className="mt-0.5 text-xs text-zinc-500">
                {s.address.street ? `${s.address.street}, ` : ""}
                {s.address.postalCode ? `${s.address.postalCode} ` : ""}
                {s.address.city}
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
