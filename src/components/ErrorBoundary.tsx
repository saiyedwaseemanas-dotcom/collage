import React from 'react';
import { ShieldAlert, RotateCcw, LogOut } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  details?: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode; onResetAuth?: () => void },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode; onResetAuth?: () => void }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let friendlyMessage = error?.message || 'An unexpected error occurred.';
    let details: string | undefined;

    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed === 'object' && 'operationType' in parsed) {
        friendlyMessage =
          parsed.error?.includes('Missing or insufficient permissions')
            ? 'Access restricted. Your account may not have permission for this action or may have been deactivated.'
            : parsed.error || friendlyMessage;
        details = `Operation: ${parsed.operationType} · Path: ${parsed.path || 'unknown'}`;
      }
    } catch {
      // Plain error message
    }

    return {
      hasError: true,
      message: friendlyMessage,
      details,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ErrorBoundary caught error:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '', details: undefined });
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#f4f8ff] dark:bg-[#040914]">
        <div className="w-full max-w-md bg-white dark:bg-[#0a1326] rounded-3xl border border-[#c8dcf8] dark:border-[#192f59] shadow-xl p-6 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 flex items-center justify-center">
            <ShieldAlert className="w-7 h-7 text-red-600 dark:text-red-400" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-[#081226] dark:text-white">
              Access or Connection Error
            </h2>
            <p className="text-xs text-[#526380] dark:text-slate-300 leading-relaxed">
              {this.state.message}
            </p>
            {this.state.details && (
              <p className="text-[11px] font-mono text-[#737686] dark:text-slate-400 bg-[#eef5ff] dark:bg-[#101e3b] px-3 py-1.5 rounded-xl">
                {this.state.details}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleReset}
              className="flex-1 h-11 rounded-xl bg-[#0b5fff] hover:bg-[#081b44] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
            {this.props.onResetAuth && (
              <button
                type="button"
                onClick={() => {
                  this.props.onResetAuth?.();
                  this.handleReset();
                }}
                className="flex-1 h-11 rounded-xl bg-[#edf4ff] dark:bg-[#101e3b] hover:bg-[#dbe8fb] text-[#081226] dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
