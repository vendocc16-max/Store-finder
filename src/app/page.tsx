import StoreFinder from "@/components/StoreFinder";
import type { Store } from "@/lib/store";
import storesData from "../../data/stores.json";

export default function Home() {
  const stores = storesData as Store[];
  return (
    <main className="min-h-screen">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <h1 className="text-xl font-semibold tracking-tight">
            Tele2 Butiker
          </h1>
          <p className="text-sm text-zinc-500">
            {stores.length} butiker
          </p>
        </div>
      </header>
      <StoreFinder stores={stores} />
    </main>
  );
}
