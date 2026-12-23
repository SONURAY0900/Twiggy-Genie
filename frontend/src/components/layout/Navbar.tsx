import { Link } from "react-router-dom";
import { UserRound, ShoppingBag, Moon, Sun } from "lucide-react";
import { Brand } from "../Brand";
import { useUI } from "@/store/ui";
import { LocationBar } from "./LocationBar";
import { BottomNav } from "./BottomNav";
export function Navbar({
  open,
  count,
}: {
  open: (name: string) => void;
  count: number;
}) {
  const { dark, toggle } = useUI();
  return (
    <header className="marketNav">
      <div className="shell row top">
        <Brand />
        <LocationBar edit={() => open("profile")} />
        <div className="spacer" />
        <BottomNav />
        <div className="spacer" />
        <button
          aria-label="Dark theme"
          aria-pressed={dark}
          className="themeSwitch"
          onClick={toggle}
        >
          {dark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <Link to="/profile" className="pill row signin" aria-label="Account">
          <UserRound size={17} />
          Account
        </Link>
        <button
          className="pill bag"
          aria-label={"Cart, " + count + " items"}
          onClick={() => open("cart")}
        >
          <ShoppingBag size={17} />
          <span>Cart</span>
          {count > 0 && <b>{count}</b>}
        </button>
      </div>
    </header>
  );
}
