import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const timers = useRef([]);
  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);
  const push = useCallback((message, type = "ok") => {
    const id = Math.random();
    setItems((x) => [...x, { id, message, type }]);
    const t = setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4000);
    timers.current.push(t);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-[60] space-y-2" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`flex items-center gap-2 rounded px-4 py-3 font-display text-sm text-white shadow-lg ${t.type === "ok" ? "bg-moss" : "bg-red-700"}`}>
            {t.type === "ok" ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />} {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
