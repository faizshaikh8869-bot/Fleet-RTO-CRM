interface NumberPlateProps {
  vehicleNumber: string;
  isCommercial: boolean;
  className?: string;
}

/** The plate keeps its physical yellow/white material in both themes. */
export function NumberPlate({
  vehicleNumber,
  isCommercial,
  className = "",
}: NumberPlateProps) {
  const displayNumber = vehicleNumber.trim().replace(/[-\s]+/g, " ");
  const material = isCommercial
    ? "var(--plate-commercial)"
    : "var(--plate-private)";

  return (
    <span
      role="img"
      aria-label={`Vehicle number ${vehicleNumber}, ${
        isCommercial ? "commercial yellow plate" : "private white plate"
      }`}
      className={`inline-flex select-none items-stretch overflow-hidden rounded-[6px] border-[1.5px] border-[var(--plate-border)] shadow-[0_1px_2px_rgba(0,0,0,0.12)] ${className}`}
      style={{ backgroundColor: material }}
    >
      <span
        aria-hidden="true"
        className="flex w-[21px] shrink-0 items-center justify-center bg-[var(--plate-strip)] text-[7px] font-bold tracking-[0.08em] text-[var(--plate-strip-ink)]"
      >
        IND
      </span>
      <span
        aria-hidden="true"
        className="whitespace-nowrap px-2.5 py-[3px] font-mono text-[13px] font-semibold leading-[18px] tracking-[0.04em] text-[var(--plate-ink)]"
      >
        {displayNumber}
      </span>
    </span>
  );
}
