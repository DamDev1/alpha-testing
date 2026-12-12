interface PholloLoaderProps {
  label?: string;
  fullScreen?: boolean;
}

export function PholloLoader({
  label,
  fullScreen = true,
}: PholloLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label || 'Loading Phollo'}
      className={`flex flex-col items-center justify-center bg-[#FAF7F0] px-6 text-[#111614] ${
        fullScreen ? 'min-h-[100dvh] w-full' : 'w-full py-20'
      }`}
    >
      <div className="flex flex-col items-center">
        {/* Wordmark with animated gold period */}
        <div className="inline-flex items-baseline select-none">
          <span className="font-display text-4xl font-extrabold leading-none tracking-[-0.035em] text-[#111614]">
            Phollo
          </span>
          <span
            aria-hidden="true"
            className="animate-phollo-dot ml-[2px] inline-block size-[10px] rounded-full bg-[#F5B700]"
          />
        </div>

        {/* Sleek indeterminate forest-green progress track */}
        <div className="mt-5 h-1 w-28 overflow-hidden rounded-full bg-[#E5DFD1]">
          <div className="animate-phollo-bar h-full w-12 rounded-full bg-[#0B5B37]" />
        </div>

        {label && (
          <p className="mt-3 text-xs font-medium text-[#6B726D]">{label}</p>
        )}
      </div>
    </div>
  );
}
