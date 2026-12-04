import { useId } from 'react';
import {
  ACTORS,
  PLAYER_PORTRAIT,
  type PortraitLook,
} from '../engine/content';
import type { ActorId } from '../engine/types';

interface Props {
  actor: ActorId | 'you';
}

function BackHair({ look }: { look: PortraitLook }) {
  const hair = look.hair;
  switch (look.hairStyle) {
    case 'long':
      return (
        <path
          d="M25 42 C21 74 28 106 38 120 L82 120 C92 106 99 74 95 42 C90 21 30 21 25 42 Z"
          fill={hair}
        />
      );
    case 'bob':
      return (
        <path
          d="M29 40 C27 22 42 15 60 15 C78 15 93 22 91 40 L93 80 C89 88 80 90 76 82 L76 52 C70 48 50 48 44 52 L44 82 C40 90 31 88 27 80 Z"
          fill={hair}
        />
      );
    case 'locs':
      return (
        <g fill={hair}>
          <rect x="26" y="30" width="10" height="66" rx="5" />
          <rect x="84" y="30" width="10" height="66" rx="5" />
          <rect x="18" y="40" width="8" height="54" rx="4" />
          <rect x="94" y="40" width="8" height="54" rx="4" />
          <rect x="38" y="18" width="8" height="30" rx="4" />
          <rect x="74" y="18" width="8" height="30" rx="4" />
        </g>
      );
    case 'curly':
      return (
        <g fill={hair}>
          <circle cx="38" cy="36" r="13" />
          <circle cx="48" cy="24" r="13" />
          <circle cx="60" cy="21" r="14" />
          <circle cx="72" cy="24" r="13" />
          <circle cx="82" cy="36" r="13" />
          <circle cx="32" cy="50" r="10" />
          <circle cx="88" cy="50" r="10" />
        </g>
      );
    case 'bun':
      return (
        <g fill={hair}>
          <circle cx="60" cy="16" r="12" />
          <path d="M33 50 C31 30 44 20 60 20 C76 20 89 30 87 50 C82 38 72 30 60 30 C48 30 38 38 33 50 Z" />
        </g>
      );
    default:
      return null;
  }
}

function FrontHair({ look }: { look: PortraitLook }) {
  const hair = look.hair;
  const style = look.hairStyle;

  return (
    <>
      {style !== 'curly' && (
        <path
          d="M33 52 C31 30 44 19 60 19 C76 19 89 30 87 52 C82 38 72 31 60 31 C48 31 38 38 33 52 Z"
          fill={hair}
        />
      )}
      <path
        d="M38 40 C44 30 54 26 60 26 C66 26 76 30 82 40 C74 35 66 33 60 33 C54 33 46 35 38 40 Z"
        fill={hair}
      />

      {(style === 'short' || style === 'undercut') && (
        <path
          d="M48 23 C55 14 68 13 77 21 C69 19 61 21 55 26 Z"
          fill={hair}
        />
      )}

      {style === 'curly' && (
        <g fill={hair}>
          <circle cx="44" cy="32" r="10" />
          <circle cx="60" cy="27" r="11" />
          <circle cx="76" cy="32" r="10" />
          <circle cx="35" cy="44" r="8" />
          <circle cx="85" cy="44" r="8" />
        </g>
      )}

      {style === 'long' && (
        <g fill={hair}>
          <path d="M31 44 C29 68 33 94 39 108 L45 104 C39 90 37 66 39 48 Z" />
          <path d="M89 44 C91 68 87 94 81 108 L75 104 C81 90 83 66 81 48 Z" />
        </g>
      )}

      {style === 'bob' && (
        <g fill={hair}>
          <path d="M28 42 C28 30 36 24 44 24 C36 32 34 42 34 54 L34 78 C30 78 28 72 28 66 Z" />
          <path d="M92 42 C92 30 84 24 76 24 C84 32 86 42 86 54 L86 78 C90 78 92 72 92 66 Z" />
        </g>
      )}

      {style === 'locs' && (
        <g fill={hair}>
          <rect x="24" y="38" width="8" height="50" rx="4" />
          <rect x="88" y="38" width="8" height="50" rx="4" />
          <rect x="35" y="30" width="8" height="34" rx="4" />
          <rect x="77" y="30" width="8" height="34" rx="4" />
        </g>
      )}
    </>
  );
}

function Outfit({ look }: { look: PortraitLook }) {
  const shirt = look.color;
  const outfit = look.outfit ?? 'shirt';

  return (
    <>
      <path
        d="M14 120 C16 100 36 90 60 90 C84 90 104 100 106 120 Z"
        fill={outfit === 'blazer' ? '#2b3440' : shirt}
      />
      {outfit === 'blazer' && (
        <>
          <path
            d="M42 94 L60 120 L78 94 C70 90 50 90 42 94 Z"
            fill={shirt}
          />
          <path
            d="M52 94 L60 112 L68 94"
            stroke="#17212a"
            strokeWidth="2"
            fill="none"
          />
        </>
      )}
      {outfit === 'shirt' && (
        <path
          d="M50 93 L60 100 L70 93"
          stroke="#ffffff55"
          strokeWidth="1.8"
          fill="none"
        />
      )}
      {outfit === 'hoodie' && (
        <>
          <path
            d="M36 96 C34 78 46 70 60 70 C74 70 86 78 84 96 C76 88 44 88 36 96 Z"
            fill={shirt}
            stroke="#00000030"
            strokeWidth="1.5"
          />
          <path
            d="M54 94 L54 106"
            stroke="#f2ede2"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M66 94 L66 106"
            stroke="#f2ede2"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      )}
      <path
        d="M54 92 L60 106 L66 92"
        stroke="#f2ede2"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
      <rect x="56" y="104" width="8" height="10" rx="1.5" fill="#f2c15c" />
    </>
  );
}

export function Portrait({ actor }: Props) {
  const look = actor === 'you' ? PLAYER_PORTRAIT : ACTORS[actor];
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const bgId = `portrait-bg-${uid}`;
  const hair = look.hair;
  const skin = look.skin;

  return (
    <svg
      className="portrait-svg"
      viewBox="0 0 120 120"
      role="img"
      aria-label={`Portrait of ${look.name}`}
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={look.color} stopOpacity="0.38" />
          <stop offset="100%" stopColor="#0a141a" stopOpacity="1" />
        </linearGradient>
      </defs>

      <rect width="120" height="120" fill="#0d171d" />
      <rect width="120" height="120" fill={`url(#${bgId})`} />
      <circle
        cx="60"
        cy="52"
        r="47"
        fill={look.color}
        opacity="0.12"
      />
      <circle
        cx="60"
        cy="52"
        r="47"
        fill="none"
        stroke={look.color}
        strokeOpacity="0.45"
        strokeWidth="2"
      />

      <BackHair look={look} />
      <Outfit look={look} />

      <rect x="52" y="73" width="16" height="22" rx="6" fill={skin} />
      <path
        d="M52 77 Q60 83 68 77"
        stroke="#000"
        strokeOpacity="0.08"
        strokeWidth="3"
        fill="none"
      />

      <ellipse cx="31" cy="55" rx="6" ry="8" fill={skin} />
      <ellipse cx="89" cy="55" rx="6" ry="8" fill={skin} />

      <ellipse cx="60" cy="52" rx="28" ry="31" fill={skin} />
      <path
        d="M60 22 C46 22 36 35 36 52 C36 67 46 79 60 82 C50 74 46 64 46 52 C46 38 52 28 60 22 Z"
        fill="#000"
        opacity="0.05"
      />

      <ellipse cx="49" cy="53" rx="4.4" ry="4.8" fill="#f7f1e6" />
      <ellipse cx="71" cy="53" rx="4.4" ry="4.8" fill="#f7f1e6" />
      <circle cx="49.5" cy="53.5" r="2.2" fill="#1b2026" />
      <circle cx="71.5" cy="53.5" r="2.2" fill="#1b2026" />

      <path
        d="M42 45 Q49 41 56 44"
        stroke={hair}
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M64 44 Q71 41 78 45"
        stroke={hair}
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M60 54 L57 63 Q60 65 63 63"
        stroke="#000"
        strokeOpacity="0.18"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />

      {look.beard && (
        <>
          <path
            d="M35 58 C35 76 46 86 60 86 C74 86 85 76 85 58 C80 70 72 75 60 75 C48 75 40 70 35 58 Z"
            fill={hair}
          />
          <path
            d="M50 67 Q60 63 70 67"
            stroke={hair}
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
          />
        </>
      )}

      <path
        d="M52 70 Q60 75 68 70"
        stroke="#5b2f2b"
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
      />

      {look.glasses && (
        <g
          fill="none"
          stroke="#c8a35e"
          strokeWidth="2.4"
          strokeLinecap="round"
        >
          <circle cx="49" cy="53" r="8.5" />
          <circle cx="71" cy="53" r="8.5" />
          <path d="M57.5 53 H62.5" />
          <path d="M40.5 51 L33 49" />
          <path d="M79.5 51 L87 49" />
        </g>
      )}

      <FrontHair look={look} />
    </svg>
  );
}
