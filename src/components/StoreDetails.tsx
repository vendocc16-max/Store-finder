"use client";

import type { Store } from "@/lib/store";

type Props = { store: Store };

export default function StoreDetails({ store }: Props) {
  return (
    <article
      className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm"
      aria-label={`Detaljer för ${store.name}`}
    >
      <h2 className="text-base font-semibold text-zinc-900">{store.name}</h2>
      <p className="mt-1 text-sm text-zinc-600">
        {store.address.street && (
          <>
            {store.address.street}
            <br />
          </>
        )}
        {store.address.postalCode} {store.address.city}
      </p>

      {store.phone && (
        <p className="mt-2 text-sm">
          <span className="text-zinc-500">Telefon: </span>
          <a
            href={`tel:${store.phone.replace(/\s+/g, "")}`}
            className="text-blue-700 hover:underline"
          >
            {store.phone}
          </a>
        </p>
      )}

      {store.hours && store.hours.length > 0 && (
        <div className="mt-3">
          <h3 className="text-xs font-medium uppercase tracking-wide text-zinc-500">
            Öppettider
          </h3>
          <table className="mt-1 w-full text-sm">
            <tbody>
              {store.hours.map((h, i) => (
                <tr key={i} className="border-t border-zinc-100">
                  <th className="py-1 pr-3 text-left font-normal text-zinc-700">
                    {h.day}
                  </th>
                  <td className="py-1 text-right tabular-nums text-zinc-900">
                    {h.opens}–{h.closes}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-3 text-sm">
        <a
          href={store.url}
          target="_blank"
          rel="noreferrer"
          className="text-blue-700 hover:underline"
        >
          Visa på tele2.se →
        </a>
      </p>
    </article>
  );
}
