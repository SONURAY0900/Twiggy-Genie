import { useState, useEffect } from "react";
import { divIcon } from "leaflet";
import {
  MapContainer,
  Marker,
  TileLayer,
  Polyline,
  Tooltip,
  useMap,
} from "react-leaflet";
import type { Details } from "@/api/tracking";
import { riderProgress } from "../order/progress";
import "leaflet/dist/leaflet.css";
function pin(type: string, html: string) {
  return divIcon({
    className: "deliveryPin " + type,
    html,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
}
const pickup = pin("pickupPin", "R"),
  drop = pin("homePin", "H"),
  rider = pin(
    "bikePin",
    '<svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><circle cx="5" cy="17" r="4"/><circle cx="19" cy="17" r="4"/><path d="M5 17l5-9 4 9H5m14 0-5-13h-3M7 8h5m-2 0h6"/></svg>',
  );
const waiting = divIcon({ ...rider.options, iconAnchor: [-14, 34] });
function Resize() {
  const map = useMap();
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}
export function DeliveryMap({ order, now }: { order: Details; now: number }) {
  const [missing, set] = useState(false);
  if (!order.route)
    return <p className="muted">Map unavailable for this order.</p>;
  const { restaurant, home } = order.route;
  const fraction = riderProgress(order, now);
  const position = {
    lat: restaurant.lat + (home.lat - restaurant.lat) * fraction,
    lng: restaurant.lng + (home.lng - restaurant.lng) * fraction,
  };
  return (
    <div className="routeMap">
      <MapContainer
        bounds={[
          [restaurant.lat, restaurant.lng],
          [home.lat, home.lng],
        ]}
        boundsOptions={{ padding: [40, 44], maxZoom: 16 }}
        scrollWheelZoom={false}
        className="deliveryMap"
      >
        <Resize />
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          eventHandlers={{
            tileerror: () => set(true),
            tileload: () => set(false),
          }}
        />
        <Polyline
          positions={[restaurant, home]}
          pathOptions={{ color: "var(--accent)", weight: 4, dashArray: "7 8" }}
        />
        <Marker
          position={restaurant}
          icon={pickup}
          title="Restaurant"
          alt="Restaurant"
        >
          <Tooltip>{order.restaurant_name}</Tooltip>
        </Marker>
        <Marker position={home} icon={drop} title="Home" alt="Home">
          <Tooltip>{order.address}</Tooltip>
        </Marker>
        {!["CANCELLED", "DELIVERED"].includes(order.status) && (
          <Marker
            position={position}
            icon={fraction === 0 ? waiting : rider}
            zIndexOffset={100}
            title="Simulated rider"
            alt="Simulated rider"
          >
            <Tooltip>Simulated rider</Tooltip>
          </Marker>
        )}
      </MapContainer>
      <small>
        R · Restaurant / H · Home /{" "}
        {order.status === "OUT_FOR_DELIVERY"
          ? "Simulated rider en route"
          : fraction === 1
            ? "Delivered"
            : "Rider at restaurant"}
      </small>
      {missing && (
        <p className="muted">
          Map tiles unavailable. The timeline will keep updating.
        </p>
      )}
    </div>
  );
}
