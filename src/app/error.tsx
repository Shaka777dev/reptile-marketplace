"use client";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <h1 className="mb-3 text-3xl">Something went wrong</h1>
      <p className="mb-8 max-w-md text-bone-300">{error.message || "Please try again."}</p>
      <button onClick={reset} className="btn btn-primary">Try again</button>
    </div>
  );
}
