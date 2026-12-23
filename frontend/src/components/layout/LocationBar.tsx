import { MapPin, ChevronDown } from "lucide-react";
import { useProfile } from "@/hooks/useProfile";
export function LocationBar({ edit }: { edit: () => void }) {
  const { profile } = useProfile();
  return (
    <button className="location row" onClick={edit} title={profile.address}>
      <MapPin size={17} />
      {profile.city}
      <ChevronDown size={15} />
    </button>
  );
}
