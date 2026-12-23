import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { checkArea, type Point } from "@/api/geo";
import { cities, type Profile } from "@/api/profile";

export function cityPoint(city: string) {
  const [lat, lng] = cities[city];
  return { lat, lng };
}

// Keep the API's printable address snapshot usable by existing orders and MCP.
export function unpack(address: string) {
  const [label, flat, street, landmark = ""] = address.split("\n");
  if (street && ["Home", "Work", "Other"].includes(label))
    return { label, flat, street, landmark: landmark.replace(/^Near /, "") };
  return { label: "Home", flat: "", street: address, landmark: "" };
}
export function useAddress(profile?: Profile) {
  const [point, pin] = useState<Point>(() =>
    profile ? { lat: profile.lat, lng: profile.lng } : cityPoint("Bengaluru"),
  );
  const [details, edit] = useState(() => unpack(profile?.address ?? ""));
  const [locating, setLocating] = useState(false);
  const [changed, setChanged] = useState(false);
  const [notice, notify] = useState("");
  const area = useQuery({
    queryKey: ["coverage", point],
    queryFn: ({ signal }) => checkArea(point, signal),
    enabled: changed,
    staleTime: Infinity,
  });
  const city = changed ? area.data?.city : profile?.city;
  function select(p: Point, street?: string) {
    pin({ lat: Number(p.lat.toFixed(6)), lng: Number(p.lng.toFixed(6)) });
    setChanged(true);
    notify("");
    if (street !== undefined)
      edit((d) => ({
        ...d,
        street: street.slice(0, 240),
        flat: "",
        landmark: "",
      }));
  }
  const complete = !!(
    city &&
    details.street.trim() &&
    details.flat.trim() &&
    !locating
  );
  function payload() {
    if (!complete || !city)
      throw Error("Choose a serviceable pin and enter your delivery address.");
    const address = [
      details.label,
      details.flat.trim(),
      details.street.trim(),
      details.landmark.trim() ? "Near " + details.landmark.trim() : "",
    ]
      .filter(Boolean)
      .join("\n");
    return { address, city, ...point };
  }
  return {
    point,
    details,
    edit,
    city,
    select,
    changed,
    area,
    locating,
    setLocating,
    notice,
    notify,
    complete,
    payload,
  };
}
export type AddressState = ReturnType<typeof useAddress>;
