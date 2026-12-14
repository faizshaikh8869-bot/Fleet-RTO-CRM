"use client";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const message =
    error.name === "BackendUnavailableError"
      ? "The alert service is temporarily unavailable. Start the backend and try again."
      : "Could not load the dashboard. Please try again.";

  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="font-headline text-headline-lg text-[var(--foreground)]">
        Dashboard unavailable
      </p>
      <p className="font-body text-body-md text-[var(--muted-foreground)] max-w-md">
        {message}
      </p>
      <button
        type="button"
        onClick={reset}
        className="h-10 px-4 rounded-[8px] bg-[var(--accent)] text-white font-label text-label-lg"
      >
        Try again
      </button>
    </div>
  );
}
