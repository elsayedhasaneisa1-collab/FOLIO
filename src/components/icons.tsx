import type { SocialPlatform } from "@/lib/design";

/* ================================================================
   Hand-drawn icon set. UI icons are stroke-based on a 24 grid.
   Social marks are solid geometry — no emoji anywhere.
   ================================================================ */

export type IconName =
  | "user"
  | "spark"
  | "grid"
  | "link"
  | "image"
  | "play"
  | "award"
  | "chart"
  | "mail"
  | "share"
  | "plus"
  | "trash"
  | "eye"
  | "eye-off"
  | "grip"
  | "check"
  | "x"
  | "copy"
  | "qr"
  | "sun"
  | "moon"
  | "menu"
  | "settings"
  | "bell"
  | "shield"
  | "download"
  | "upload"
  | "logout"
  | "search"
  | "save"
  | "undo"
  | "redo"
  | "monitor"
  | "phone"
  | "alert"
  | "info"
  | "chevron"
  | "arrow"
  | "external"
  | "layers"
  | "lock"
  | "send"
  | "clock"
  | "whatsapp"
  | "telegram";

const STROKE: Record<IconName, React.ReactNode> = {
  whatsapp: (
    <>
      <path d="M20.1 3.9A11.4 11.4 0 0 0 2.2 17.5L1 23l5.6-1.2A11.4 11.4 0 0 0 20.1 3.9Z" />
      <path d="M8.1 7.2c-.3-.6-.6-.6-.9-.6h-.7c-.2 0-.6.1-.9.5-.3.3-1.2 1.2-1.2 2.9s1.2 3.3 1.4 3.5c.2.2 2.4 3.8 5.9 5.1 2.9 1.1 3.5.9 4.1.8.6-.1 1.9-.8 2.2-1.6.3-.8.3-1.5.2-1.6-.1-.1-.3-.2-.7-.4l-2.2-1c-.3-.1-.5-.2-.7.2l-1 1.2c-.2.2-.4.3-.7.1a9 9 0 0 1-2.7-1.7 10 10 0 0 1-1.9-2.4c-.2-.3 0-.5.1-.7l.5-.6c.2-.2.2-.4.3-.6.1-.2 0-.5 0-.6z" />
    </>
  ),
  telegram: (
    <>
      <path d="M22 3 2.8 10.4c-1.3.5-1.3 1.2-.2 1.5l4.9 1.5 1.9 6.1c.2.7.1 1 .8 1 .5 0 .8-.2 1.1-.5l2.4-2.3 5 3.7c.9.5 1.5.2 1.7-.8L23 4.4c.3-1.2-.4-1.8-1-1.4Z" />
      <path d="m7.5 13.1 11.8-7.4-9.3 9.1-.4 4.1" />
    </>
  ),

  user: (
    <>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M4.5 20c.9-3.6 3.9-5.6 7.5-5.6s6.6 2 7.5 5.6" />
    </>
  ),
  spark: (
    <>
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" />
      <path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" />
    </>
  ),
  grid: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" />
      <rect x="13.5" y="3.5" width="7" height="4.5" />
      <rect x="3.5" y="13.5" width="7" height="7" />
      <rect x="13.5" y="11" width="7" height="9.5" />
    </>
  ),
  link: (
    <>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 1 0-5.7-5.7l-1.3 1.3" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 1 0 5.7 5.7l1.3-1.3" />
    </>
  ),
  image: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="1.5" />
      <circle cx="8.5" cy="9.5" r="1.6" />
      <path d="M4 17l4.5-4.5 3.5 3.5 3-2.5L20 17" />
    </>
  ),
  play: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M10.5 9.2l4.5 2.8-4.5 2.8z" />
    </>
  ),
  award: (
    <>
      <circle cx="12" cy="9" r="5" />
      <path d="M8.5 13.5L7 21l5-2.6L17 21l-1.5-7.5" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20V4" />
      <path d="M4 20h16" />
      <path d="M8 20v-6M12 20V8M16 20v-9M20 20v-4" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="1.5" />
      <path d="M3.5 7l8.5 6 8.5-6" />
    </>
  ),
  share: (
    <>
      <circle cx="6" cy="12" r="2.6" />
      <circle cx="17.5" cy="6" r="2.6" />
      <circle cx="17.5" cy="18" r="2.6" />
      <path d="M8.4 10.8l6.8-3.5M8.4 13.2l6.8 3.5" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  trash: (
    <>
      <path d="M4.5 7h15" />
      <path d="M9.5 7V4.5h5V7" />
      <path d="M6.5 7l1 12.5h9L17.5 7" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  "eye-off": (
    <>
      <path d="M4 4l16 16" />
      <path d="M9.6 5.9A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3.3 4.1" />
      <path d="M6.4 7.6A16.6 16.6 0 0 0 2.5 12S6 18.5 12 18.5c1.2 0 2.3-.2 3.3-.6" />
      <path d="M10 10a2.9 2.9 0 0 0 4 4" />
    </>
  ),
  grip: (
    <>
      <circle cx="9" cy="6" r="1.2" />
      <circle cx="15" cy="6" r="1.2" />
      <circle cx="9" cy="12" r="1.2" />
      <circle cx="15" cy="12" r="1.2" />
      <circle cx="9" cy="18" r="1.2" />
      <circle cx="15" cy="18" r="1.2" />
    </>
  ),
  check: <path d="M4.5 12.5l5 5 10-11" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  copy: (
    <>
      <rect x="8.5" y="8.5" width="12" height="12" rx="1.5" />
      <path d="M15.5 5.5H4.5v11" />
    </>
  ),
  qr: (
    <>
      <rect x="3.5" y="3.5" width="6" height="6" />
      <rect x="14.5" y="3.5" width="6" height="6" />
      <rect x="3.5" y="14.5" width="6" height="6" />
      <path d="M14.5 14.5h3v3h-3zM20.5 14.5v3M17.5 20.5h3M14.5 20.5h1" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6" />
    </>
  ),
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.8l1.4 2.3 2.7-.5.4 2.7 2.5 1.1-1.3 2.4 1.3 2.4-2.5 1.1-.4 2.7-2.7-.5L12 21.2l-1.4-2.3-2.7.5-.4-2.7-2.5-1.1L6.3 12 5 9.6l2.5-1.1.4-2.7 2.7.5z" />
    </>
  ),
  bell: (
    <>
      <path d="M6 9a6 6 0 1 1 12 0c0 4 1.2 5.6 2 6.4H4c.8-.8 2-2.4 2-6.4z" />
      <path d="M10 19a2.2 2.2 0 0 0 4 0" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3l7.5 2.6v5.6c0 4.6-3 8-7.5 9.8-4.5-1.8-7.5-5.2-7.5-9.8V5.6z" />
      <path d="M8.8 12.2l2.2 2.2 4.2-4.6" />
    </>
  ),
  download: (
    <>
      <path d="M12 3.5v11" />
      <path d="M7.5 10.5L12 15l4.5-4.5" />
      <path d="M4.5 19.5h15" />
    </>
  ),
  upload: (
    <>
      <path d="M12 15.5v-11" />
      <path d="M7.5 8.5L12 4l4.5 4.5" />
      <path d="M4.5 19.5h15" />
    </>
  ),
  logout: (
    <>
      <path d="M15 4.5H6.5v15H15" />
      <path d="M11 12h9M17 8.5l3.5 3.5L17 15.5" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </>
  ),
  save: (
    <>
      <path d="M4.5 4.5h11L19.5 8.5v11h-15z" />
      <path d="M8 4.5v5h7v-5" />
      <rect x="7.5" y="13" width="9" height="6.5" />
    </>
  ),
  undo: (
    <>
      <path d="M4 9h10a5.5 5.5 0 1 1 0 11H8" />
      <path d="M7.5 5L4 9l3.5 4" />
    </>
  ),
  redo: (
    <>
      <path d="M20 9H10a5.5 5.5 0 1 0 0 11h6" />
      <path d="M16.5 5L20 9l-3.5 4" />
    </>
  ),
  monitor: (
    <>
      <rect x="3" y="4.5" width="18" height="12" rx="1.5" />
      <path d="M8.5 20.5h7M12 16.5v4" />
    </>
  ),
  phone: (
    <>
      <rect x="7" y="2.5" width="10" height="19" rx="2" />
      <path d="M10.8 18.5h2.4" />
    </>
  ),
  alert: (
    <>
      <path d="M12 3.5L21.5 20h-19z" />
      <path d="M12 9.5v4.5M12 16.8v.2" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.5M12 7.6v.2" />
    </>
  ),
  chevron: <path d="M9 5.5l6.5 6.5L9 18.5" />,
  arrow: (
    <>
      <path d="M19 12H5" />
      <path d="M11 6l-6 6 6 6" />
    </>
  ),
  external: (
    <>
      <path d="M13.5 4.5H19.5v6" />
      <path d="M19.5 4.5L11 13" />
      <path d="M18 14v5.5H4.5V6H10" />
    </>
  ),
  layers: (
    <>
      <path d="M12 3.5l8.5 4.5L12 12.5 3.5 8z" />
      <path d="M3.5 12.5L12 17l8.5-4.5" />
      <path d="M3.5 16.5L12 21l8.5-4.5" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="9.5" rx="1.5" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </>
  ),
  send: (
    <>
      <path d="M21 3.5L3 10.5l7 2.8 2.8 7z" />
      <path d="M10 13.3L21 3.5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7v5.3l3.4 2" />
    </>
  ),
};

export function Icon({
  name,
  size = 18,
  className = "",
  strokeWidth = 1.6,
}: {
  name: IconName;
  size?: number;
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {STROKE[name]}
    </svg>
  );
}

/* ------------------------- social marks ------------------------- */

const BRAND: Record<SocialPlatform, React.ReactNode> = {
  instagram: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="12" cy="12" r="4.1" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="17.2" cy="6.8" r="1.25" />
    </>
  ),
  facebook: (
    <path d="M13.6 21.5v-8.2h2.8l.5-3.2h-3.3V8c0-.9.3-1.6 1.7-1.6h1.7V3.6c-.3 0-1.4-.1-2.6-.1-2.6 0-4.3 1.5-4.3 4.4v2.2H7.3v3.2h2.8v8.2z" />
  ),
  tiktok: (
    <path d="M16.6 2.8c.4 2.1 1.8 3.6 3.8 3.8v2.7c-1.4.1-2.7-.3-3.9-1.1v6.4c0 3.4-2.6 5.9-5.9 5.9S4.7 18 4.7 14.6c0-3.2 2.6-5.8 5.9-5.6v2.9c-.3-.1-.7-.2-1-.2-1.6 0-2.9 1.3-2.9 2.9s1.3 2.9 2.9 2.9c1.7 0 2.9-1.3 2.9-3.1z" />
  ),
  youtube: (
    <>
      <path d="M21.6 7.4a2.6 2.6 0 0 0-1.8-1.9C18.1 5.1 12 5.1 12 5.1s-6.1 0-7.8.4a2.6 2.6 0 0 0-1.8 1.9A27 27 0 0 0 2 12.2a27 27 0 0 0 .4 4.8 2.6 2.6 0 0 0 1.8 1.9c1.7.4 7.8.4 7.8.4s6.1 0 7.8-.4a2.6 2.6 0 0 0 1.8-1.9 27 27 0 0 0 .4-4.8 27 27 0 0 0-.4-4.8z" />
      <path d="M10 15.4V9l5.4 3.2z" fill="var(--surface, #fff)" />
    </>
  ),
  telegram: (
    <path d="M21.7 3.4 2.9 10.7c-1 .4-1 1.8.1 2.1l4.7 1.4 1.8 5.4c.3.8 1.3 1.1 2 .4l2.5-2.5 4.7 3.4c.7.5 1.7.2 2-.7l3.1-14.9c.2-1-.8-1.9-2.1-1.9z" />
  ),
  whatsapp: (
    <path d="M12 2.2a9.8 9.8 0 0 0-8.4 14.9L2.1 22l5.1-1.4A9.8 9.8 0 1 0 12 2.2zm5.7 14c-.2.7-1.3 1.3-1.9 1.4-.5.1-1.1.2-3.4-.7-2.9-1.2-4.8-4.2-4.9-4.4-.2-.2-1.2-1.7-1.2-3.1s.7-2.2 1-2.6c.3-.3.6-.4.8-.4h.6c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .6l-.4.6-.3.3c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.1 1 2 1.3 2.3 1.5.3.1.5.1.7-.1l.9-1c.2-.2.4-.2.6-.1l2 .9c.2.1.4.2.4.3.1.1.1.5-.1 1z" />
  ),
  github: (
    <path d="M12 2.2A10 10 0 0 0 8.8 21.7c.5.1.7-.2.7-.5v-1.8c-2.8.6-3.4-1.3-3.4-1.3-.5-1.1-1.1-1.4-1.1-1.4-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.4 1.1 3 .8.1-.7.4-1.1.6-1.4-2.2-.2-4.6-1.1-4.6-4.9 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.6 0 0 .8-.3 2.7 1a9.3 9.3 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.3.2 2.3.1 2.6.6.7 1 1.6 1 2.7 0 3.8-2.4 4.7-4.6 4.9.4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5A10 10 0 0 0 12 2.2z" />
  ),
  linkedin: (
    <>
      <path d="M5 3.4a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z" />
      <path d="M3 9.2h4v11.4H3z" />
      <path d="M9 9.2h3.8v1.6h.1c.5-1 1.8-2 3.7-2 4 0 4.7 2.5 4.7 6v5.8h-4v-5.2c0-1.3 0-2.9-1.8-2.9s-2.1 1.4-2.1 2.8v5.3H9z" />
    </>
  ),
  x: (
    <path d="M17.5 3h3.1l-6.8 7.7L22 21h-6.3l-4.9-6.3L5.2 21H2.1l7.2-8.2L2 3h6.4l4.4 5.9zm-1.1 16.2h1.7L7.7 4.7H5.9z" />
  ),
  discord: (
    <path d="M19.3 5.4A16 16 0 0 0 15.4 4l-.3.5c1.3.3 2.4.9 3.4 1.6-1.6-.8-3.3-1.2-5.5-1.2s-3.9.4-5.5 1.2c1-.7 2.1-1.3 3.4-1.6L10.6 4a16 16 0 0 0-3.9 1.4C4.2 8.8 3.6 12.1 3.9 15.4c1.5 1.1 3 1.8 4.4 2.3l1-1.4c-.8-.3-1.5-.7-2.1-1.1l.5-.4c2 .9 4.1 1.4 6.3 1.4s4.3-.5 6.3-1.4l.5.4c-.6.4-1.3.8-2.1 1.1l1 1.4c1.4-.5 2.9-1.2 4.4-2.3.4-3.9-.6-7.2-2.8-10zM9.3 13.6c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.6.8 1.6 1.8-.7 1.8-1.6 1.8zm5.4 0c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.6.8 1.6 1.8-.7 1.8-1.6 1.8z" />
  ),
  custom: (
    <>
      <path d="M10.2 13.8a3.8 3.8 0 0 0 5.4 0l2.9-2.9a3.8 3.8 0 1 0-5.4-5.4l-1.2 1.2" />
      <path d="M13.8 10.2a3.8 3.8 0 0 0-5.4 0l-2.9 2.9a3.8 3.8 0 1 0 5.4 5.4l1.2-1.2" />
    </>
  ),
};

export function SocialIcon({
  platform,
  size = 22,
  className = "",
}: {
  platform: SocialPlatform;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {BRAND[platform]}
    </svg>
  );
}

/** The FOLIO wordmark lockup — a printed masthead, drawn as vectors. */
export function FolioMark({
  size = 34,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className={className}
      role="img"
      aria-label="FOLIO"
    >
      <rect x="1.5" y="1.5" width="45" height="45" fill="var(--accent, #d2452b)" />
      <rect x="7" y="7" width="34" height="34" fill="none" stroke="var(--surface, #f4efe6)" strokeWidth="1.5" />
      <path
        d="M15 34V14h13.4v4.2h-8.6v4h7.2v4.1h-7.2V34z"
        fill="var(--surface, #f4efe6)"
      />
      <rect x="30.4" y="14" width="4.2" height="20" fill="var(--surface, #f4efe6)" />
      <circle cx="24" cy="41" r="1.6" fill="var(--brass, #b8912f)" />
    </svg>
  );
}
