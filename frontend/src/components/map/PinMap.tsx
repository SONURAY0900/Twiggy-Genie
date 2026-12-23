import { useEffect, useState } from "react";
import { divIcon, type LatLng } from "leaflet";
import { MapContainer, Marker, TileLayer, useMapEvents } from "react-leaflet";
import type { Point } from "@/api/geo";
import "leaflet/dist/leaflet.css";

const icon = divIcon({
  className: "twigPin",
  html: "<span></span>",
  iconSize: [34, 42],
  iconAnchor: [17, 41],
});
type Props = { point: Point; onPin: (p: Point) => void };
function Controls({ point, onPin }: Props) {
  const [missing, setMissing] = useState(false);
  const [moved, setMoved] = useState(false);
  function choose(p: LatLng) {
    const { lat, lng } = p.wrap();
    onPin({ lat, lng });
  }
  const map = useMapEvents({
    click: (e) => choose(e.latlng),
    moveend: (e) => setMoved(e.target.getCenter().distanceTo(point) > 5),
  });
  useEffect(() => {
    const container = map.getContainer();
    container.setAttribute(
      "aria-label",
      "Delivery map. Pan with arrow keys, then use the map centre button.",
    );
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(container);
    return () => observer.disconnect();
  }, [map]);
  useEffect(() => {
    map.setView(point, Math.max(14, map.getZoom()), { animate: false });
    setMoved(false);
  }, [map, point]);
  return (
    <>
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        eventHandlers={{
          tileerror: () => setMissing(true),
          tileload: () => setMissing(false),
        }}
      />
      <Marker
        position={point}
        icon={icon}
        draggable
        title="Delivery pin"
        eventHandlers={{ dragend: (e) => choose(e.target.getLatLng()) }}
      />
      {missing && (
        <div className="tileWarning" role="status">
          Map tiles unavailable. Search or use your location.
        </div>
      )}
      {moved && (
        <button
          className="mapCentre"
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            choose(map.getCenter());
          }}
        >
          Use map centre
        </button>
      )}
    </>
  );
}
export function PinMap(props: Props) {
  return (
    <MapContainer
      center={props.point}
      zoom={14}
      scrollWheelZoom={false}
      className="deliveryMap"
      attributionControl
    >
      <Controls {...props} />
    </MapContainer>
  );
}
