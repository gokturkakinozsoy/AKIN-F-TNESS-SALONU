import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Home, RefreshCw, ShieldAlert, WifiOff } from 'lucide-react';
import { withTranslation, type WithTranslation } from 'react-i18next';
import { getFriendlyErrorMessage } from '../../utils/errorMessages';
import { captureClientException } from '../../utils/sentryClient';

interface AppErrorBoundaryProps extends WithTranslation {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  error: unknown;
}

class AppErrorBoundaryBase extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  public state: AppErrorBoundaryState = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uygulama hata sınırı yakaladı:', error.message, errorInfo.componentStack);
    captureClientException(error, { componentStack: errorInfo.componentStack });
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  private handleReloadHome = () => {
    window.history.replaceState(null, '', '/');
    window.location.reload();
  };

  public render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const { t } = this.props;
    const info = getFriendlyErrorMessage(this.state.error);
    const Icon =
      info.kind === 'network'
        ? WifiOff
        : info.kind === 'permission' || info.kind === 'auth'
        ? ShieldAlert
        : AlertTriangle;

    return (
      <div className="min-h-screen bg-[#121416] text-[#e2e8f0] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-lg bg-[#1a1d20] border border-white/[0.1] rounded-2xl p-6 sm:p-8 space-y-6 text-center">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto">
            <Icon className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#00ff66]">
              {t('brand.fullName')}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#e2e8f0]">
              {info.title}
            </h1>
            <p className="text-sm text-[#94a3b8] leading-relaxed">
              {info.message}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={this.handleRetry}
              className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#00ff66] text-[#121416] font-semibold text-sm hover:bg-[#10b981] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{t('common.retry')}</span>
            </button>

            <button
              type="button"
              onClick={this.handleReloadHome}
              className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#121416] text-[#e2e8f0] border border-white/[0.12] hover:border-[#00ff66] font-semibold text-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>{t('common.reloadPage')}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}

const AppErrorBoundary = withTranslation()(AppErrorBoundaryBase);
export default AppErrorBoundary;
