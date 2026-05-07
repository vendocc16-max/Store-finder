"use client";

import { useEffect } from "react";
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Store } from "@/lib/store";

// Fix the default marker icon for bundlers — Leaflet's default _getIconUrl
// references images relative to its own CSS, which Next/webpack don't
// rewrite. We just point at the CDN copies of the images.
const DefaultIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});
// Override the default so every <Marker /> picks this up.
L.Marker.prototype.options.icon = DefaultIcon;

type Props = {
  stores: Store[];
  selectedStoreId: string | null;
  onSelect: (id: string) => void;
};

function FlyToSelected({
  stores,
  selectedStoreId,
}: {
  stores: Store[];
  selectedStoreId: string | null;
}) {
  const map = useMap();
  useEffect(() => {
    if (!selectedStoreId) return;
    const s = stores.find((x) => x.id === selectedStoreId);
    if (!s) return;
    map.flyTo([s.lat, s.lng], 15, { duration: 0.8 });
  }, [selectedStoreId, stores, map]);
  return null;
}

export default function StoreMap({
  stores,
  selectedStoreId,
  onSelect,
}: Props) {
  return (
    <MapContainer
      center={[62.0, 15.0]}
      zoom={5}
      scrollWheelZoom
      style={{ height: "100%", width: "100%" }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {stores.map((s) => (
        <Marker
          key={s.id}
          position={[s.lat, s.lng]}
          eventHandlers={{ click: () => onSelect(s.id) }}
        >
          <Popup>
            <strong>{s.name}</strong>
            <br />
            {s.address.street && (
              <>
                {s.address.street}
                <br />
              </>
            )}
            {s.address.postalCode} {s.address.city}
          </Popup>
        </Marker>
      ))}
      <FlyToSelected stores={stores} selectedStoreId={selectedStoreId} />
    </MapContainer>
  );
}
