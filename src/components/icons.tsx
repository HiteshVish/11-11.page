import type { SVGProps } from "react";

export function Spark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} viewBox="0 0 110 100" aria-hidden="true">
      <g fill="#fff3e6">
        <path d="M50 7C52 32 60 42 87 50C60 58 52 68 50 93C48 68 40 58 13 50C40 42 48 32 50 7Z" />
        <path d="M77 13C78 20 80 23 89 25C80 27 78 30 77 37C76 30 74 27 65 25C74 23 76 20 77 13Z" />
        <path d="M23 71C24 75 25 77 30 78C25 79 24 81 23 85C22 81 21 79 16 78C21 77 22 75 23 71Z" />
      </g>
    </svg>
  );
}
export function BrandMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} viewBox="0 0 100 100" aria-hidden="true">
      <path
        fill="#fff4e2"
        d="M44 18C47 42 56 50 82 53C56 57 47 65 44 90C41 65 32 57 6 53C32 50 41 42 44 18Z"
      />
      <path
        fill="#fff4e2"
        d="M82 4C83 14 86 17 96 19C86 21 83 24 82 34C81 24 78 21 68 19C78 17 81 14 82 4Z"
      />
    </svg>
  );
}
export function GoogleMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      width="18"
      height="18"
      viewBox="0 0 48 48"
      aria-hidden="true"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M47 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.200 7.200-10.400 7.200-17.6z"
      />
      <path
        fill="#FBBC05"
        d="M10.5 28.6a14.500 14.500 0 0 1 0-9.2l-7.900-6.200a24 24 0 0 0 0 21.600z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.100 1.400-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.5-9.900l-7.900 6.2C6.500 42.600 14.600 48 24 48z"
      />
    </svg>
  );
}
