interface SantaMailboxProps {
  isSending?: boolean;
  justSent?: boolean;
}

export function SantaMailbox({ isSending = false, justSent = false }: SantaMailboxProps) {
  return (
    <div className="relative mx-auto flex w-56 flex-col items-center select-none sm:w-64">
      {/* Animated flying envelope dropping into the slot */}
      {isSending && (
        <div className="animate-envelope-fly pointer-events-none absolute top-16 left-1/2 z-30 -translate-x-1/2">
          <div className="flex h-12 w-18 items-center justify-center rounded-md border-2 border-amber-400 bg-amber-50 shadow-lg">
            <div className="h-3.5 w-3.5 rounded-full bg-red-700 ring-2 ring-amber-400" />
          </div>
        </div>
      )}

      {/* Golden sparkle burst on delivery */}
      {justSent && (
        <div
          className="animate-sparkle pointer-events-none absolute top-16 left-1/2 z-30 -translate-x-1/2"
          aria-hidden="true"
        >
          <svg width="110" height="80" viewBox="0 0 110 80" fill="none">
            <path d="M55 4 L58 18 L72 21 L58 24 L55 38 L52 24 L38 21 L52 18 Z" fill="#FDE047" />
            <circle cx="22" cy="36" r="4" fill="#FBBF24" />
            <circle cx="88" cy="32" r="4.5" fill="#FDE047" />
            <circle cx="34" cy="14" r="3" fill="#FEF3C7" />
            <circle cx="78" cy="14" r="3" fill="#FBBF24" />
          </svg>
        </div>
      )}

      <div className={justSent ? 'animate-mailbox-bounce w-full' : 'w-full'}>
        <svg
          viewBox="0 0 240 300"
          className="w-full drop-shadow-[0_18px_28px_rgba(0,0,0,0.5)]"
          fill="none"
          aria-label="Buzón rojo de Santa Claus"
        >
          {/* Ground snow mound */}
          <ellipse cx="120" cy="284" rx="76" ry="11" fill="#E2E8F0" opacity="0.25" />

          {/* Post / Pedestal */}
          <rect x="104" y="182" width="32" height="98" rx="4" fill="#450A0A" />
          <rect x="108" y="182" width="8" height="98" fill="#7F1D1D" opacity="0.6" />
          <rect x="88" y="266" width="64" height="14" rx="6" fill="#7F1D1D" stroke="#FBBF24" strokeWidth="2" />

          {/* Mailbox body */}
          <path
            d="M54 96 C54 46, 186 46, 186 96 L186 196 C186 202, 181 206, 175 206 L65 206 C59 206, 54 202, 54 196 Z"
            fill="#B91C1C"
            stroke="#7F1D1D"
            strokeWidth="3"
          />
          {/* Subtle shine */}
          <path
            d="M68 96 C68 62, 102 58, 114 60"
            stroke="#EF4444"
            strokeWidth="6"
            strokeLinecap="round"
            opacity="0.55"
          />

          {/* Snow cap on top */}
          <path
            d="M52 92 C58 52, 182 52, 188 92 C180 98, 170 90, 160 94 C146 99, 134 88, 120 93 C106 98, 94 88, 80 94 C68 99, 58 92, 52 92 Z"
            fill="#F8FAFC"
          />

          {/* Mail slot & golden flap */}
          <rect x="74" y="106" width="92" height="22" rx="6" fill="#450A0A" stroke="#FBBF24" strokeWidth="2.5" />
          <rect
            x="80"
            y={isSending ? '116' : '111'}
            width="80"
            height={isSending ? '6' : '12'}
            rx="3"
            fill="#F59E0B"
          />

          {/* Gold Crest Plate */}
          <rect x="70" y="140" width="100" height="48" rx="8" fill="#7F1D1D" stroke="#FBBF24" strokeWidth="2" />
          <text
            x="120"
            y="160"
            textAnchor="middle"
            fill="#FDE68A"
            fontSize="11"
            fontWeight="700"
            letterSpacing="1.5"
          >
            POLO NORTE
          </text>
          <text
            x="120"
            y="177"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="12"
            fontWeight="800"
            letterSpacing="1"
          >
            SANTA MAIL
          </text>

          {/* Holly leaf & berries decoration */}
          <g transform="translate(158, 182)">
            <ellipse cx="0" cy="0" rx="8" ry="4" transform="rotate(-25)" fill="#15803D" />
            <ellipse cx="10" cy="4" rx="8" ry="4" transform="rotate(25)" fill="#166534" />
            <circle cx="5" cy="2" r="3.2" fill="#EF4444" />
            <circle cx="1" cy="6" r="2.8" fill="#DC2626" />
          </g>
        </svg>
      </div>
    </div>
  );
}
