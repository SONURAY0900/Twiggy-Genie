import { MapPin, ChevronDown } from "lucide-react";
import { useProfile } from "@/hooks/useProfile";
export function LocationBar({ edit }: { edit: () => void }) {
  const { profile } = useProfile();
  return (
    <button
      className="location row"
      onClick={edit}
      title={profile.address}
      aria-label={profile.city}
    >
      <MapPin size={17} />
      <span>
        {profile.city}
        <small>{profile.address?.replaceAll("\n", ", ")}</small>
      </span>
      <ChevronDown size={15} />
    </button>
  );
}
