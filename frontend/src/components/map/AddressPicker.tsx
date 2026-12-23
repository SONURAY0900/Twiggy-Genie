import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { LocateFixed, MapPin, Search } from "lucide-react";
import { searchPlaces } from "@/api/geo";
import { cities } from "@/api/profile";
import { cityPoint, type AddressState } from "@/hooks/useAddress";
import { PinMap } from "./PinMap";
import "./picker.css";

export function AddressPicker({ state: s }: { state: AddressState }) {
  const [text, type] = useState(""),
    [term, submit] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const results = useQuery({
    queryKey: ["places", term],
    queryFn: ({ signal }) => searchPlaces(term, signal),
    enabled: !!term,
    staleTime: 60 * 60 * 1000,
  });
  function search() {
    if (text.trim().length < 3) {
      input.current?.focus();
      s.notify("Enter at least three characters.");
      return;
    }
    s.notify("");
    if (term === text.trim()) void results.refetch();
    else submit(text.trim());
  }
  function clear() {
    type("");
    submit("");
  }
  function locate() {
    clear();
    s.setLocating(true);
    function fallback() {
      s.setLocating(false);
      s.select(cityPoint("Bengaluru"), "");
      s.notify(
        "Location unavailable. Starting in Bengaluru. Move the pin to your address.",
      );
    }
    if (!navigator.geolocation) return fallback();
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        s.setLocating(false);
        s.select({ lat: coords.latitude, lng: coords.longitude }, "");
      },
      fallback,
      { timeout: 9000, maximumAge: 30000 },
    );
  }
  const { details: d } = s;
  return (
    <fieldset className="picker" disabled={s.locating}>
      <div className="placeSearch">
        <input
          type="search"
          aria-label="Search area or landmark"
          maxLength={160}
          placeholder="Search area or landmark"
          value={text}
          ref={input}
          onChange={(e) => {
            type(e.target.value);
            submit("");
            s.notify("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (!e.nativeEvent.isComposing) search();
            }
            if (e.key === "Escape" && term) {
              e.stopPropagation();
              clear();
            }
          }}
        />
        <button
          className="icon"
          type="button"
          aria-label="Search places"
          onClick={search}
        >
          <Search size={19} />
        </button>
      </div>
      {term && (
        <div aria-live="polite" className="places">
          {results.isFetching ? (
            "Searching…"
          ) : results.error ? (
            <>
              <span>{results.error.message}</span>{" "}
              <button
                type="button"
                className="textlink"
                onClick={() => void results.refetch()}
              >
                Retry
              </button>
            </>
          ) : results.data?.length ? (
            results.data.map((place) => (
              <button
                type="button"
                key={place.lat + ":" + place.lng + place.label}
                onClick={() => {
                  s.select(place, place.label);
                  clear();
                }}
              >
                {place.label}
              </button>
            ))
          ) : (
            "No places found. Try a nearby landmark."
          )}
        </div>
      )}
      <div className="row between pinTools">
        <button type="button" className="row textlink" onClick={locate}>
          <LocateFixed size={17} />
          {s.locating ? "Locating…" : "Use my location"}
        </button>
        <select
          aria-label="Delivery city"
          value={s.city ?? ""}
          onChange={(e) => {
            s.select(cityPoint(e.target.value), "");
            clear();
          }}
        >
          <option disabled value="">
            Choose city
          </option>
          {Object.keys(cities).map((city) => (
            <option key={city}>{city}</option>
          ))}
        </select>
      </div>
      {s.notice && <small role="status">{s.notice}</small>}
      <div aria-busy={s.locating} className="mapFrame">
        <PinMap
          point={s.point}
          onPin={(p) => {
            if (!s.locating) {
              s.select(p);
              clear();
            }
          }}
        />
      </div>
      <div className="row area" aria-live="polite">
        <MapPin size={17} />
        {!s.changed && !s.city ? (
          <button
            type="button"
            className="textlink"
            onClick={() => s.select(s.point)}
          >
            Use this pin in Bengaluru
          </button>
        ) : s.changed && s.area.isPending ? (
          "Checking delivery area…"
        ) : s.area.error ? (
          <button type="button" onClick={() => void s.area.refetch()}>
            Could not check delivery. Retry
          </button>
        ) : s.city ? (
          <>
            <strong>{s.city}</strong> · Drag or tap to adjust
          </>
        ) : (
          <strong className="error">Not serviceable yet</strong>
        )}
      </div>
      <div className="addressFields">
        <label>
          Label
          <select
            value={d.label}
            onChange={(e) => s.edit({ ...d, label: e.target.value })}
          >
            {["Home", "Work", "Other"].map((label) => (
              <option key={label}>{label}</option>
            ))}
          </select>
        </label>
        <label>
          Flat or building
          <input
            required
            maxLength={90}
            value={d.flat}
            placeholder="Flat 4B"
            onChange={(e) => s.edit({ ...d, flat: e.target.value })}
          />
        </label>
      </div>
      <label>
        Street and area
        <input
          required
          maxLength={240}
          value={d.street}
          placeholder="Street, neighbourhood"
          onChange={(e) => s.edit({ ...d, street: e.target.value })}
        />
      </label>
      <label>
        Landmark (optional)
        <input
          maxLength={120}
          value={d.landmark}
          placeholder="Nearby landmark"
          onChange={(e) => s.edit({ ...d, landmark: e.target.value })}
        />
      </label>
    </fieldset>
  );
}
