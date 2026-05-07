"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import type { Store } from "@/lib/store";
import StoreList from "./StoreList";
import StoreDetails from "./StoreDetails";

// Map must be loaded client-only — Leaflet touches `window`.
const StoreMap = dynamic(() => import("./StoreMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center bg-zinc-100 text-zinc-500">
      Laddar karta…
    </div>
  ),
});

type Props = { stores: Store[] };

export default function StoreFinder({ stores }: Props) {
  const [query, setQuery] = useState("");
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return stores;
    return stores.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.address.city.toLowerCase().includes(q),
    );
  }, [query, stores]);

  // Auto-select if exactly one match.
  useEffect(() => {
    if (filtered.length === 1) {
      setSelectedStoreId(filtered[0].id);
    }
  }, [filtered]);

  // If selected store gets filtered out, clear selection.
  useEffect(() => {
    if (
      selectedStoreId &&
      !filtered.some((s) => s.id === selectedStoreId)
    ) {
      setSelectedStoreId(null);
    }
  }, [filtered, selectedStoreId]);

  const selected =
    stores.find((s) => s.id === selectedStoreId) ?? null;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4 p-4 md:h-[calc(100vh-72px)] md:flex-row">
      <section className="flex flex-col gap-3 md:w-[380px] md:flex-shrink-0">
        <label className="block">
          <span className="sr-only">Sök butik</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Sök efter stad eller butiksnamn…"
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm shadow-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200"
          />
        </label>

        {selected && <StoreDetails store={selected} />}

        <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-zinc-200 bg-white">
          <StoreList
            stores={filtered}
            selectedId={selectedStoreId}
            onSelect={setSelectedStoreId}
          />
        </div>
      </section>

      <section className="h-[60vh] min-h-[400px] flex-1 overflow-hidden rounded-lg border border-zinc-200 bg-white md:h-auto">
        <StoreMap
          stores={filtered}
          selectedStoreId={selectedStoreId}
          onSelect={setSelectedStoreId}
        />
      </section>
    </div>
  );
}
