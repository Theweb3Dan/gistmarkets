// GistMarkets mark — a speech bubble (the gist) with two white dots and one
// gold dot: the crowd talking, one call standing out. Violet #9945FF.

export default function Mark({ size = 28 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="GistMarkets mark"
      style={{ flexShrink: 0, display: "block" }}
    >
      <defs>
        <linearGradient id="gm-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9945ff" />
          <stop offset="1" stopColor="#7c2ff5" />
        </linearGradient>
      </defs>
      <rect x="4" y="6" width="56" height="40" rx="14" fill="url(#gm-g)" />
      <path d="M16 44 L12 58 L28 46 Z" fill="#7c2ff5" />
      <circle cx="20" cy="26" r="4" fill="#ffffff" />
      <circle cx="32" cy="26" r="4" fill="#ffffff" />
      <circle cx="44" cy="26" r="4" fill="#d4af37" />
    </svg>
  );
}
