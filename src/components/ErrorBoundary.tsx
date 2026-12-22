import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'একটি অপ্রত্যাশিত ত্রুটি ঘটেছে।',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F5F5] text-[#212121] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E5E7EB] rounded-xl p-6 text-center space-y-4 shadow-sm">
            <h1 className="font-display text-xl font-bold">
              কিছু একটা সমস্যা হয়েছে
            </h1>
            <p className="text-sm text-[#666666] leading-relaxed">
              তথ্য লোড করার সময় সাময়িক সমস্যা দেখা দিয়েছে। অনুগ্রহ করে পৃষ্ঠাটি
              রিফ্রেশ করুন।
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="w-full sm:w-auto px-5 py-2.5 bg-[#F85606] hover:bg-[#E04D05] text-white text-sm font-bold rounded-lg cursor-pointer transition-colors"
              >
                পুনরায় লোড করুন
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    window.localStorage.removeItem('mfh_selected_lang');
                  } catch {
                    // Ignore storage error
                  }
                  window.location.href = '/';
                }}
                className="w-full sm:w-auto px-4 py-2.5 bg-white hover:bg-[#F5F5F5] text-[#212121] border border-[#D1D5DB] text-sm font-semibold rounded-lg cursor-pointer transition-colors"
              >
                হোম পেজে যান
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
