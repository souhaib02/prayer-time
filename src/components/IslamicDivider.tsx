export function IslamicStarIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="6.5"
        y="6.5"
        width="19"
        height="19"
        stroke="currentColor"
        strokeWidth="1.25"
      />
      <rect
        x="6.5"
        y="6.5"
        width="19"
        height="19"
        transform="rotate(45 16 16)"
        stroke="currentColor"
        strokeWidth="1.25"
      />
      <circle cx="16" cy="16" r="2.2" fill="currentColor" />
    </svg>
  );
}

export function IslamicDivider() {
  return (
    <div className="flex items-center gap-4 my-8" aria-hidden="true">
      <div className="h-px flex-1 bg-[#E3DDD0]" />
      <IslamicStarIcon className="w-5 h-5 text-[#9A6B2F]" />
      <div className="h-px flex-1 bg-[#E3DDD0]" />
    </div>
  );
}
