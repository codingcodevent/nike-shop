import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || "Unexpected error" };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("UI ErrorBoundary caught:", error, info);
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-color)] p-6 text-center">
          <div className="max-w-sm rounded-[24px] border border-[var(--border-strong)] bg-[var(--secondary-bg)] p-6">
            <h1 className="mb-2 text-lg font-extrabold">Xatolik yuz berdi</h1>
            <p className="mb-4 text-[13px] text-[var(--hint-color)]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-11 w-full rounded-full bg-[var(--btn-color)] px-5 text-sm font-bold text-[var(--btn-text-color)]"
            >
              Sahifani yangilash
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
