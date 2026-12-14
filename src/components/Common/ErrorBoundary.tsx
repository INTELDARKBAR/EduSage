import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'An unexpected interface error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto my-16 max-w-lg rounded-xl border border-rose-200 bg-white p-8 text-center dark:border-rose-900/50 dark:bg-[#131c24]">
          <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Classroom recovery needed
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="mt-5 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
          >
            Return to classroom
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
