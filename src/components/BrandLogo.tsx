interface BrandLogoProps {
  compact?: boolean;
  onClick?: () => void;
}

export function BrandLogo({ compact = false, onClick }: BrandLogoProps) {
  return (
    <div
      onClick={onClick}
      className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${onClick ? 'cursor-pointer' : ''}`}
    >
      <svg
        width={compact ? 28 : 32}
        height={compact ? 28 : 32}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="36" height="36" rx="9" fill="#1D4ED8" />
        <path
          d="M15 9.5C15 8.67157 15.6716 8 16.5 8H19.5C20.3284 8 21 8.67157 21 9.5V15H26.5C27.3284 15 28 15.6716 28 16.5V19.5C28 20.3284 27.3284 21 26.5 21H21V26.5C21 27.3284 20.3284 28 19.5 28H16.5C15.6716 28 15 27.3284 15 26.5V21H9.5C8.67157 21 8 20.3284 8 19.5V16.5C8 15.6716 8.67157 15 9.5 15H15V9.5Z"
          fill="#FFFFFF"
          fillOpacity="0.96"
        />
        <path
          d="M11 18H14.5L16.2 14.5L19.1 21.5L21 18H25"
          stroke="#1D4ED8"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="font-display text-[17px] font-bold tracking-tight text-[#0F172A]">
        MediAdmin AI
      </span>
    </div>
  );
}
