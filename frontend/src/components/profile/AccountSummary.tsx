import { useAuth } from "@/store/auth";
import { UserRound } from "lucide-react";

export function AccountSummary() {
  const { name, email, phone } = useAuth();
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join("")
    .toUpperCase();
  return (
    <div
      className="row accountSummary"
      role="group"
      aria-label="Account details"
    >
      <span className="accountInitials" aria-hidden="true">
        {initials || <UserRound size={22} />}
      </span>
      <div>
        <strong>{name || "My account"}</strong>
        {email && <p>{email}</p>}
        {phone && <p>{phone}</p>}
      </div>
    </div>
  );
}
