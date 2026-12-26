import React from 'react';

/**
 * Inline SVG icons rendered by React itself.
 *
 * This replaces the old lucide CDN script, whose createIcons() call
 * replaced React-owned <i> elements with <svg> nodes behind React's
 * back. When React later tried to update/remove those nodes (e.g. the
 * contact-sheet button swapping to a spinner on click) it threw a
 * removeChild error and, with no error boundary, blanked the page.
 */
export type IconName =
  | 'camera'
  | 'scroll-text'
  | 'file-down'
  | 'layout-grid'
  | 'zoom-in'
  | 'download'
  | 'rotate-ccw'
  | 'x'
  | 'image-plus'
  | 'sparkles'
  | 'heart'
  | 'check'
  | 'shield'
  | 'wand'
  | 'layers'
  | 'aperture';

const PATHS: Record<IconName, React.ReactNode> = {
  camera: (
    <>
      <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  'scroll-text': (
    <>
      <path d="M8 4h11a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H8" />
      <path d="M8 4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2" />
      <path d="M11 9h6M11 13h6" />
    </>
  ),
  'file-down': (
    <>
      <path d="M6 3h8l4 4v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
      <path d="M14 3v4h4" />
      <path d="M12 11v6m0 0-2.5-2.5M12 17l2.5-2.5" />
    </>
  ),
  'layout-grid': (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1" />
      <rect x="13" y="4" width="7" height="7" rx="1" />
      <rect x="4" y="13" width="7" height="7" rx="1" />
      <rect x="13" y="13" width="7" height="7" rx="1" />
    </>
  ),
  'zoom-in': (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3M11 8v6M8 11h6" />
    </>
  ),
  download: (
    <>
      <path d="M12 4v11m0 0 4-4m-4 4-4-4" />
      <path d="M4 19h16" />
    </>
  ),
  'rotate-ccw': (
    <>
      <path d="M4 10a8 8 0 1 1-1 6" />
      <path d="M3 4v6h6" />
    </>
  ),
  x: <path d="M5 5l14 14M19 5L5 19" />,
  sparkles: (
    <>
      <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
      <path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" />
    </>
  ),
  heart: <path d="M12 20.5S4 15.5 4 9.8A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8c0 5.7-8 10.7-8 10.7Z" />,
  check: <path d="m4.5 12.5 5 5 10-11" />,
  shield: (
    <>
      <path d="M12 3l7 2.5V11c0 4.8-3 8.2-7 10-4-1.8-7-5.2-7-10V5.5L12 3Z" />
      <path d="m9 11.5 2.2 2.2L15.5 9.5" />
    </>
  ),
  wand: (
    <>
      <path d="m5 19 9.5-9.5" />
      <path d="M15 4l.7 1.8L17.5 6.5l-1.8.7L15 9l-.7-1.8L12.5 6.5l1.8-.7L15 4Z" />
      <path d="M19 10l.5 1.2L20.7 11.7l-1.2.5L19 13.4l-.5-1.2-1.2-.5 1.2-.5L19 10Z" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="m3 13 9 5 9-5" />
    </>
  ),
  aperture: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M14.5 3.5 10 12M20.5 9.5H12M17 20l-5-8.5M9.5 20.5 14 12M3.5 14.5H12M7 4l5 8" />
    </>
  ),
  'image-plus': (
    <>
      <rect x="3" y="5" width="18" height="15" rx="2" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m4 18 5-5 3 3 3-3 5 5" />
    </>
  ),
};

interface IconProps {
  name: IconName;
  className?: string;
  size?: number;
}

export const Icon: React.FC<IconProps> = ({ name, className, size = 20 }) => (
  <svg
    className={className}
    width={size}
    height={size}
    style={{ flex: 'none' }}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    {PATHS[name]}
  </svg>
);
