const icons = {
  arrow: <path d="M3 12h18m-8-8 8 8-8 8" />,
  pause: (
    <path
      fill="currentColor"
      stroke="none"
      d="M5 4q0-1 1-1h3q1 0 1 1v16q0 1-1 1H6q-1 0-1-1zm9 0q0-1 1-1h3q1 0 1 1v16q0 1-1 1h-3q-1 0-1-1z"
    />
  ),
  play: <path fill="currentColor" d="M6 4a.5.5 0 0 1 1-.5l13 8a.5.5 0 0 1 0 1l-13 8a.5.5 0 0 1-1-.5z" />,
  expand: <path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5" />,
  restore: <path d="M4 9h5V4m6 0v5h5M9 20v-5H4m16 0h-5v5" />,
  tune: (
    <>
      <path d="M3 7h3m6 0h9M3 17h9m6 0h3" />
      <circle cx="9" cy="7" r="2.7" />
      <circle cx="15" cy="17" r="2.7" />
    </>
  ),
  share: (
    <>
      <path d="M12 15V3m-5 5 5-5 5 5m-11 3H4v8q0 2 2 2h12q2 0 2-2v-8h-2" />
    </>
  ),
  dice: (
    <g transform="rotate(12 12 12)">
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path strokeWidth="2.8" d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01" />
    </g>
  ),
  code: <path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16" />,
  close: <path d="m6 6 12 12M6 18 18 6" />,
  copy: (
    <>
      <rect x="8" y="8" width="13" height="13" rx="2" />
      <path d="M15 5q0-2-2-2H5q-2 0-2 2v8q0 2 2 2" />
    </>
  ),
  check: <path d="m4 13 5 5L20 6" />,
  external: <path d="M6 18 18 6M7 6h11v11" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5m0-9v.1" />
    </>
  ),
};

export function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icons[name]}
    </svg>
  );
}
