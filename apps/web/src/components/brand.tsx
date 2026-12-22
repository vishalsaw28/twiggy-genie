import { Sparkles } from "lucide-react";
export function Brand() {
  return (
    <div className="brand">
      <Sparkles size={26} strokeWidth={2.4} /> Twiggy <i>Genie</i>
    </div>
  );
}
export function Bowl() {
  return (
    <svg viewBox="0 0 440 315" aria-hidden="true" className="bowl">
      <ellipse cx="217" cy="287" rx="152" ry="15" fill="#002f28" opacity=".3" />
      <g fill="none" stroke="#fbebc5" strokeWidth="7" strokeLinecap="round">
        {[136, 181, 226].map((x) => (
          <path key={x} d={`M${x},83 c-29,-28 24,-32 0,-59`} />
        ))}
      </g>
      <path
        d="M237 154 L399 26 M250 163 L419 61"
        stroke="#f4ab49"
        strokeWidth="11"
        strokeLinecap="round"
      />
      <ellipse cx="218" cy="160" rx="164" ry="61" fill="#fee7b7" stroke="#fff9df" strokeWidth="9" />
      <ellipse cx="218" cy="166" rx="152" ry="48" fill="#c44417" />
      <g fill="none" stroke="#ffc341" strokeWidth="10">
        {Array.from({ length: 6 }, (_, i) => (
          <path key={i} d={`M83 ${149 + i * 7} q55 -80 102 0 t112 -10`} />
        ))}
      </g>
      <g transform="rotate(-22 278 150)">
        <ellipse cx="278" cy="150" rx="56" ry="39" fill="#fff9df" />
        <ellipse cx="282" cy="153" rx="27" ry="23" fill="#ff9b22" />
      </g>
      <g fill="#86bb5a">
        {[0, 1, 2, 3, 4].map((i) => (
          <ellipse
            key={i}
            cx={123 + i * 14}
            cy={163 - i * 6}
            rx="13"
            ry="29"
            transform={`rotate(${i * 29 - 55} ${123 + i * 14} ${163 - i * 6})`}
          />
        ))}
      </g>
      <path
        d="M48 156 Q215 246 388 156 Q365 263 277 277 L269 291 H166 L157 277 Q74 260 48 156Z"
        fill="#ff6c39"
      />
      <path d="M69 198 Q218 266 365 198" stroke="#fff0c8" strokeWidth="7" fill="none" />
      <path
        d="M176 245 Q218 276 260 245"
        stroke="#163d35"
        strokeWidth="6"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="157" cy="237" r="6" fill="#163d35" />
      <circle cx="279" cy="237" r="6" fill="#163d35" />
      <path
        d="M53 49l8 23 24 9-24 8-8 24-9-24-23-8 23-9zm345 166 6 17 17 6-17 6-6 17-6-17-17-6 17-6z"
        fill="#ffcf61"
      />
    </svg>
  );
}
