const paths = {
  wishes:
    "M12 2c1.4 7 3 8.6 10 10-7 1.4-8.6 3-10 10-1.4-7-3-8.6-10-10 7-1.4 8.6-3 10-10Z",
  replies:
    "M8 17H6l-4 4V6a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H8ZM7 8h10M7 12h6",
  users:
    "M15 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM3 21a8 6 0 0 1 16 0M18 5a4 4 0 0 1 0 7M19 16q3 1 3 5",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6",
  refresh: "M21 3v6h-6M3 21v-6h6M21 9A9.5 9.5 0 0 0 3 8m0 7a9.5 9.5 0 0 0 18 1",
  logout: "M9 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4M9 12h12m-5-5 5 5-5 5",
  previous: "M15 6l-6 6 6 6",
  next: "M9 6l6 6-6 6",
} as const;

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      stroke="currentColor"
      fill="none"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
