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
  | 'image-plus';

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
}

export const Icon: React.FC<IconProps> = ({ name, className }) => (
  <svg
    className={className}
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
