/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

interface WaymarkMarkProps {
  size?: number;
  className?: string;
}

/**
 * Minimal geometric Waymark emblem representing an accessible waypoint guide.
 */
export function WaymarkMark({ size = 22, className = '' }: WaymarkMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="2.5"
        y="2.5"
        width="19"
        height="19"
        rx="5"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M7 15.5L12 7.5L17 15.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="14.5" r="1.6" fill="currentColor" />
    </svg>
  );
}
