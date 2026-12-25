import type { SaverName } from "./gallery";

// The index doubles as a key to the collection. Each mark uses one ink.
const marks = {
  poker: <path fill="#b32649" d="M24 1C20 10 3 14 3 27c0 11 12 15 19 6-1 6-4 10-9 13h22c-5-3-8-7-9-13 7 9 19 5 19-6C45 14 28 10 24 1Z" />,
  quest: (
    <path
      fill="#087d95"
      fillRule="evenodd"
      d="M4 46V22a20 20 0 1 1 40 0v24H4Zm16.7-19.8a7 7 0 1 1 6.6 0L31 39H17Z"
    />
  ),
  life: (
    <g fill="#f34c24">
      {[0, 1, 2, 3, 5, 6, 7, 8].map((n) => (
        <circle key={n} cx={8 + (n % 3) * 16} cy={8 + Math.floor(n / 3) * 16} r="7.8" />
      ))}
    </g>
  ),
  tank: (
    <path
      fill="#2259ef"
      fillRule="evenodd"
      d="M14 24Q31-3 48 24Q31 51 14 24L1 38V10Zm20-3a3 3 0 1 0 6 0 3 3 0 1 0-6 0"
    />
  ),
  starliner: (
    <g fill="#884ee8">
      <path d="M21 1C23 17 27 21 41 24C27 27 23 31 21 47C18 31 15 27 1 24C15 21 18 17 21 1Z" />
      <path d="M39 0Q40 8 47 9Q40 10 39 18Q38 10 31 9Q38 8 39 0Z" />
      <circle cx="38" cy="37" r="4" />
    </g>
  ),
  pipes: (
    <path
      stroke="#009774"
      strokeWidth="11"
      fill="none"
      d="M1 38H9a7 7 0 0 0 0-14 7 7 0 0 1 0-14h30a7 7 0 0 1 0 14 7 7 0 0 0 0 14h8"
    />
  ),
  ski: <path fill="#2485d6" d="M0 41 19 5l8 15-11 21zm20 0 13-25 14 25z" />,
  rain: <path fill="#54a32b" d="M10 5h8L8 32H0zm11 0h8L15 43H7zm11 0h8L30 32h-8zm7 11h8L37 43h-8z" />,
  fractal: (
    <g fill="#f34789">
      {Array.from({ length: 8 }, (_, i) => (
        <ellipse key={i} cx="24" cy="13" rx="6" ry="13" transform={`rotate(${i * 45} 24 24)`} />
      ))}
      <circle cx="24" cy="24" r="5" fill="var(--paper)" />
    </g>
  ),
  maze: <path stroke="#ee7d00" strokeWidth="6" fill="none" d="M5 45V5h38v38H15V15h18v18h-9v-9" />,
  golf: (
    <path
      fill="#008b4b"
      fillRule="evenodd"
      d="M14 33V2L44 12 18 22v11q18 1 18 6 0 6-17 6T2 39q0-4 12-6M11 38a5 2 0 1 0 10 0 5 2 0 1 0-10 0"
    />
  ),
};

export function SceneMark({ name }: { name: SaverName }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="scene-mark">
      {marks[name]}
    </svg>
  );
}
