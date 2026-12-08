import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = error.message || 'Непредвиденная ошибка приложения';
    try {
      const parsed = JSON.parse(message);
      if (parsed && typeof parsed.error === 'string') {
        message = parsed.error;
      }
    } catch {
      // plain error string
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('App ErrorBoundary caught:', error, info);
  }

  private handleResetCacheAndReload = async (): Promise<void> => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)));
      }
    } catch {
      // ignore cleanup failures
    }
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-zinc-950 p-6 text-zinc-100">
        <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-zinc-900/95 p-6 shadow-2xl space-y-4">
          <div className="text-lg font-display font-bold text-rose-300">
            Произошла ошибка
          </div>
          <p className="text-xs text-zinc-300 leading-relaxed break-words">
            {this.state.message}
          </p>
          <div className="flex flex-col gap-2">
            <button
              onClick={() => window.location.reload()}
              className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm py-2.5 px-4 transition-colors cursor-pointer"
            >
              Перезагрузить игру
            </button>
            <button
              onClick={() => void this.handleResetCacheAndReload()}
              className="w-full rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-zinc-200 font-semibold text-xs py-2 px-4 transition-colors cursor-pointer"
            >
              Сбросить кэш ярлыка и перезагрузить
            </button>
          </div>
        </div>
      </div>
    );
  }
}
