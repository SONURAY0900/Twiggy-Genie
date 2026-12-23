export function Bowl() {
  return (
    <svg
      className="bowlArt"
      viewBox="0 0 480 345"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="ceramic" x2="1" y2="0.6">
          <stop stopColor="#fffdf0" />
          <stop offset="1" stopColor="#ffdda7" />
        </linearGradient>
        <path
          id="star"
          d="M0 -23Q2 -2 19 0Q2 2 0 23Q-2 2 -19 0Q-2 -2 0 -23"
          fill="#fff3ce"
        />
      </defs>
      <ellipse
        cx="233"
        cy="307"
        rx="174"
        ry="17"
        fill="#a22b11"
        opacity=".28"
      />
      <use href="#star" x="58" y="111" />
      <use href="#star" x="418" y="218" />
      <use href="#star" transform="translate(373 250) scale(.6)" />
      <g stroke="#fff5d6" strokeWidth="6" strokeLinecap="round" opacity=".8">
        {[0, 1, 2].map((i) => (
          <path
            key={i}
            transform={
              "translate(" + (137 + i * 39) + " " + (i === 1 ? 0 : 20) + ")"
            }
            d="M10 79C35 54 -17 44 11 17"
          />
        ))}
      </g>
      <g stroke="#522518" strokeWidth="10" strokeLinecap="round">
        <path d="M266 150L429 33M255 139L391 13" />
      </g>
      <path
        d="M71 165Q87 270 187 293L190 306Q235 317 281 306L284 293Q380 270 398 165"
        fill="url(#ceramic)"
      />
      <ellipse cx="235" cy="165" rx="164" ry="51" fill="#fff8db" />
      <ellipse cx="235" cy="165" rx="149" ry="43" fill="#983923" />
      <g stroke="#ffbf43" strokeWidth="9" strokeLinecap="round">
        {[0, 1, 2, 3, 4].map((i) => (
          <path
            key={i}
            transform={"translate(" + i * 13 + " " + i * 1 + ")"}
            d="M134 181C149 144 187 199 223 156S262 163 274 176"
          />
        ))}
      </g>
      <path
        d="M243 152Q205 126 226 106T260 126Q266 70 301 89Q322 108 280 144Q335 103 344 131T289 167Z"
        fill="#617742"
      />
      <ellipse
        cx="154"
        cy="146"
        rx="50"
        ry="33"
        transform="rotate(-24 154 146)"
        fill="#fff9df"
      />
      <ellipse cx="164" cy="143" rx="23" ry="20" fill="#ff9d11" />
      <g fill="#ffcda1">
        <rect
          x="301"
          y="140"
          width="47"
          height="36"
          rx="6"
          transform="rotate(15 301 140)"
        />
        <rect
          x="271"
          y="156"
          width="36"
          height="28"
          rx="5"
          transform="rotate(-10 271 156)"
        />
      </g>
      <g stroke="#96ae58" strokeWidth="6">
        {[
          [119, 176],
          [195, 167],
          [227, 134],
          [250, 181],
          [343, 157],
          [176, 189],
          [215, 191],
        ].map(([x, y]) => (
          <ellipse
            key={x}
            cx={x}
            cy={y}
            rx="8"
            ry="5"
            transform={"rotate(-26 " + x + " " + y + ")"}
          />
        ))}
      </g>
      <g stroke="#53261a" strokeWidth="7" strokeLinecap="round">
        <path d="M201 239v7m68-7v7m-50 4q16 23 32 0" />
      </g>
    </svg>
  );
}
