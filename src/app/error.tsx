"use client";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container-page flex min-h-[70vh] flex-col items-start justify-center py-20">
      <h1 className="mb-4 text-4xl">Something went wrong</h1>
      <p className="mb-8 max-w-[52ch] text-lg text-ink-700">{error.message || "Please try again."}</p>
      <button onClick={reset} className="btn btn-primary">Try again</button>
    </div>
  );
}
