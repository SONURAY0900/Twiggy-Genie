import { Link } from "react-router-dom";
export function Brand() {
  return (
    <Link to="/" aria-label="Twiggy Genie" className="brand row">
      <svg
        width="36"
        height="36"
        viewBox="0 0 36 36"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M5 3h27l-3 7h-8l-5 23H8l5-23H2z" />
        <path d="M24 13h6l-3 12-8 8z" />
      </svg>
      <span>Twiggy Genie</span>
    </Link>
  );
}
