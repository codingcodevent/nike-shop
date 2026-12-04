import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

type ToastTone = "default" | "success" | "error";

interface ToastState {
  message: string;
  tone: ToastTone;
  id: number;
}

interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, tone: ToastTone = "default") => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
    }
    setToast({ message, tone, id: Date.now() });
    timerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast ? (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(88px+var(--safe-bottom))] left-1/2 z-80 max-w-[calc(100%-32px)] -translate-x-1/2 rounded-full border border-white/25 bg-[#12141a]/88 px-4.5 py-2.5 text-center text-[13px] font-semibold text-white shadow-xl backdrop-blur-xl dark:border-white/80 dark:bg-[#f4f5f8]/92 dark:text-[#111111]"
        >
          {toast.tone === "error" ? (
            <span className="mr-1.5 text-red-400 dark:text-red-600" aria-hidden="true">
              !
            </span>
          ) : null}
          {toast.message}
        </div>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
