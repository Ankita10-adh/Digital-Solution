import { Loader2 } from "lucide-react";

export function Loading({ label = "Loading" }) {
  return (
    <div className="flex items-center gap-2 py-16 font-display text-stone" role="status">
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> {label}
    </div>
  );
}

export function ErrorState({ message = "We couldn't load this. Refresh the page or try again in a minute." }) {
  return <p className="py-16 font-display text-red-700" role="alert">{message}</p>;
}

export function Empty({ children }) {
  return <p className="py-12 font-display text-stone">{children}</p>;
}
