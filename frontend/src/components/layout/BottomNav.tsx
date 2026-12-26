import { House, MessageSquareText, ReceiptText } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
const pages = [
  ["/", "Home", House],
  ["/genie", "Ask Genie", MessageSquareText],
  ["/orders", "Orders", ReceiptText],
] as const;
export function BottomNav() {
  const go = useNavigate(),
    { pathname } = useLocation();
  return (
    <nav className="row" aria-label="Main">
      {pages.map(([url, label, Icon]) => (
        <button
          className="row"
          key={url}
          aria-current={
            pathname === url || pathname.startsWith(url + "/")
              ? "page"
              : undefined
          }
          onClick={() => go(url)}
        >
          <Icon size={17} />
          {label}
        </button>
      ))}
    </nav>
  );
}
