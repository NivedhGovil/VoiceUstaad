import type { ReactNode, SVGProps } from 'react';

/** Small inline icon set, so the app needs no icon font or network request. */

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 24, children, ...rest }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const MicIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="9" y="2.5" width="6" height="11.5" rx="3" />
    <path d="M5.5 11a6.5 6.5 0 0 0 13 0" />
    <path d="M12 17.5v4" />
  </Svg>
);
export const HomeIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3.5 11 12 4l8.5 7" />
    <path d="M5.5 9.5V20h5v-5.5h3V20h5V9.5" />
  </Svg>
);
export const StopIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="6.5" y="6.5" width="11" height="11" rx="2.5" fill="currentColor" stroke="none" />
  </Svg>
);
export const SendIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 12h13" />
    <path d="M12.5 6.5 18 12l-5.5 5.5" />
  </Svg>
);
export const SpeakerIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 9.5h3l4.5-4v13L7 14.5H4z" />
    <path d="M15.5 9a4 4 0 0 1 0 6" />
    <path d="M18 6.5a7.5 7.5 0 0 1 0 11" />
  </Svg>
);
export const MuteIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 9.5h3l4.5-4v13L7 14.5H4z" />
    <path d="m16 9.5 5 5" />
    <path d="m21 9.5-5 5" />
  </Svg>
);
export const CheckIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Svg>
);
export const CrossIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="m6.5 6.5 11 11" />
    <path d="m17.5 6.5-11 11" />
  </Svg>
);
export const AlertIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3.5 2.8 19.5h18.4z" />
    <path d="M12 10v4.5" />
    <path d="M12 17.2v.3" />
  </Svg>
);
export const ShieldIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3 5 5.8v5.4c0 4.300 2.900 7.700 7 9.300 4.100-1.600 7-5 7-9.300V5.800z" />
    <path d="m9 12 2.200 2.200L15.200 10" />
  </Svg>
);
export const WrenchIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M14.500 6.200a4 4 0 0 0-5.300 5.300L3.500 17.200l3.300 3.300 5.700-5.700a4 4 0 0 0 5.300-5.300l-2.700 2.700-2.400-.600-.600-2.400z" />
  </Svg>
);
export const BookIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 4.500h10.500a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z" />
    <path d="M5 17a3 3 0 0 1 3-3h10.500" />
    <path d="M9 8.500h5.500" />
  </Svg>
);
export const UserIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="8.500" r="3.800" />
    <path d="M4.500 20a7.500 7.500 0 0 1 15 0" />
  </Svg>
);
export const ChevronDown = (p: IconProps) => (
  <Svg {...p}>
    <path d="m6.500 9.500 5.500 5.500 5.500-5.500" />
  </Svg>
);
export const ChevronRight = (p: IconProps) => (
  <Svg {...p}>
    <path d="m9.500 6.500 5.500 5.500-5.500 5.500" />
  </Svg>
);
export const MoreIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="5.500" cy="12" r="1.300" fill="currentColor" />
    <circle cx="12" cy="12" r="1.300" fill="currentColor" />
    <circle cx="18.500" cy="12" r="1.300" fill="currentColor" />
  </Svg>
);
export const SearchIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="11" cy="11" r="6.500" />
    <path d="m16 16 4.500 4.500" />
  </Svg>
);
export const GlobeIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18" />
    <path d="M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9s1.3-6.4 3.8-9z" />
  </Svg>
);

export const ChatIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4.500 5.500h15v10.500h-8l-4.500 4v-4h-2.500z" />
    <path d="M8.500 9.500h7" />
    <path d="M8.500 12.500h4.500" />
  </Svg>
);
export const RupeeIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M7 5h10" />
    <path d="M7 9h10" />
    <path d="M7 5h3a4 4 0 0 1 0 8H7l7 7" />
  </Svg>
);
export const BadgeIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="9" r="5.500" />
    <path d="m8.500 13.500-1.500 7 5-2.700 5 2.700-1.500-7" />
  </Svg>
);
export const CardIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3.500" y="5" width="17" height="14" rx="2.500" />
    <path d="M7.500 10h6" />
    <path d="M7.500 14h9" />
  </Svg>
);
export const PlayIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 5.500v13l10.500-6.500z" fill="currentColor" stroke="none" />
  </Svg>
);
export const UndoIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8.500 5.500 4.500 9.500l4 4" />
    <path d="M4.500 9.500h9a5 5 0 0 1 0 10H9" />
  </Svg>
);
export const WifiOffIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 4l18 17" />
    <path d="M5 12.500a10 10 0 0 1 3.500-2.300" />
    <path d="M12.500 9.200a10 10 0 0 1 6.500 3.300" />
    <path d="M8.500 16a5 5 0 0 1 5.500-1" />
    <path d="M12 19.500v.200" />
  </Svg>
);
export const KeyboardIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="6.500" width="18" height="11" rx="2.500" />
    <path d="M7 10.500h.200M10.500 10.500h.200M14 10.500h.200M17.200 10.500h.200M8 14h8" />
  </Svg>
);
export const TapIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9.500 11V5.500a1.700 1.700 0 0 1 3.400 0V11" />
    <path d="M12.900 10.500v-1a1.600 1.600 0 0 1 3.200 0v1.500a1.600 1.600 0 0 1 3.200 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.800L5 14.500a1.600 1.600 0 0 1 2.700-1.700l1.800 2.200" />
  </Svg>
);
export const HelpIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.500 9.500a2.600 2.600 0 1 1 3.700 2.300c-.800.400-1.200 1-1.200 1.900" />
    <path d="M12 17v.200" />
  </Svg>
);
export const StoreIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 9.500 5.500 4.500h13L20 9.500" />
    <path d="M4 9.500a2.700 2.700 0 0 0 5.300 0 2.700 2.700 0 0 0 5.400 0 2.700 2.700 0 0 0 5.300 0" />
    <path d="M5.500 12v7.500h13V12" />
  </Svg>
);
export const RefreshIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M19.500 12a7.500 7.500 0 1 1-2.200-5.300" />
    <path d="M19.500 4.500v4.500H15" />
  </Svg>
);
export const CopyIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="8.500" y="8.500" width="11" height="11" rx="2" />
    <path d="M5.500 15.500h-1v-11h11v1" />
  </Svg>
);
export const ShareIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 15V4" />
    <path d="m7.500 8 4.500-4.500L16.500 8" />
    <path d="M5 13v6.500h14V13" />
  </Svg>
);
export const ClockIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.500" />
    <path d="M12 7.500V12l3 2" />
  </Svg>
);
export const PlusIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 5.500v13" />
    <path d="M5.500 12h13" />
  </Svg>
);
export const TrashIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 7.500h14" />
    <path d="M9.500 7.500v-2.500h5v2.500" />
    <path d="m7 7.500 1 12h8l1-12" />
  </Svg>
);

/** The app mark: a speech wave inside a nut, for "voice" and "repair". */
/* Workshop icons for the bottom bar. */
export const ToolboxIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2.5" y="8" width="19" height="12" rx="2" />
    <path d="M8.5 8V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V8M2.5 13h19M10 11.5v3M14 11.5v3" />
  </Svg>
);
export const HardHatIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 17h18v2.5H3zM4.5 17a7.5 7.5 0 0 1 15 0" />
    <path d="M10 9.7V6h4v3.7M12 6v4" />
  </Svg>
);
export const ClipboardIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="5" y="4" width="14" height="17.5" rx="2" />
    <path d="M9 2.5h6v3H9zM8.5 11h7M8.5 14.5h7M8.5 18h4" />
  </Svg>
);
export const BoltIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z" />
  </Svg>
);

export const TextIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 18 9 5h1l5 13M5.8 13.5h7.4M15.5 18l3-7.5 3 7.5M16.5 15.5h4" />
  </Svg>
);

export const MapIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5zM9 4v13.5M15 6.5V20" />
  </Svg>
);
export const MailIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3.5 6.5 8.5 6.5 8.5-6.5" />
  </Svg>
);
export const PinIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" />
    <circle cx="12" cy="10" r="2.3" />
  </Svg>
);
export const UsersIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8" />
  </Svg>
);
export const KeyIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="7.5" cy="15.5" r="4" />
    <path d="m10.5 12.5 9-9M16 7l2.5 2.5M18.5 4.5 21 7" />
  </Svg>
);
export const StampIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9 3h6v5.5c0 1.5 1 2.5 2.5 3H19a1 1 0 0 1 1 1V15H4v-2.5a1 1 0 0 1 1-1h1.5C8 11 9 10 9 8.5zM5 19h14" />
  </Svg>
);

export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path d="M24 2.500 42.600 13.250v21.500L24 45.500 5.400 34.750v-21.500z" fill="var(--brand)" />
      <path d="M24 7.200 38.500 15.600v16.800L24 40.800 9.500 32.400V15.600z" fill="var(--ink)" />
      <g stroke="var(--brand)" strokeWidth="3.200" strokeLinecap="round">
        <path d="M15 21.500v5" />
        <path d="M19.500 18v12" />
        <path d="M24 14.500v19" />
        <path d="M28.500 18v12" />
        <path d="M33 21.500v5" />
      </g>
    </svg>
  );
}
