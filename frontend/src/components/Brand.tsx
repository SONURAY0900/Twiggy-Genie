export function Genie({ size = 42 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      aria-hidden="true"
      viewBox="0 0 72 72"
      fill="none"
    >
      <path
        d="M5 32Q5 29 9 29H63Q67 29 67 32C65 52 53 63 36 63S7 52 5 32Z"
        fill="#f35725"
      />
      <path
        d="M23 62Q36 65 49 62"
        stroke="#f35725"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M23 40v5m26-5v5m-19 3q6 8 12 0"
        stroke="white"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M36 1Q38 13 49 15Q38 17 36 27Q34 17 23 15Q34 13 36 1Z"
        fill="#f35725"
      />
      <path
        d="M56 8Q57 14 63 15Q57 16 56 22Q55 16 49 15Q55 14 56 8M15 14Q16 19 21 20Q16 21 15 26Q14 21 9 20Q14 19 15 14"
        fill="#ff9c24"
      />
    </svg>
  );
}
export function Brand() {
  return (
    <a href="/" className="brand row">
      <Genie />{" "}
      <span>
        Twiggy <b>Genie</b>
      </span>
    </a>
  );
}
