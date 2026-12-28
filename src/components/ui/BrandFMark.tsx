import React from 'react';

export function BrandFMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={Math.round(size * 0.82)}
      height={size}
      viewBox="0 0 28 34"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
    >
      <path d="M4 2H26V8.5H10.5V14.5H23V20.5H10.5V32H4V2Z" fill="#E50914" />
    </svg>
  );
}
