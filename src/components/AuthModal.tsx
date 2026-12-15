import React, { useEffect, useState } from 'react';
import { AlertCircle, BookOpen, X } from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  initialTab: 'login' | 'register';
  contextMessage?: string;
  onClose: () => void;
  onLogin: (username: string) => Promise<void>;
  onRegister: (username: string) => Promise<void>;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialTab,
  contextMessage,
  onClose,
  onLogin,
  onRegister,
}) => {
  const [activeTab, setActiveTab] = useState<'login' | 'register'>(initialTab);
  const [username, setUsername] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setError('');
      setUsername('');
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (activeTab === 'register') {
        await onRegister(username);
      } else {
        await onLogin(username);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-[#FBF9F5] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-[#1E3A8A]" aria-hidden="true" />
            <h2
              id="auth-modal-title"
              className="font-display text-xl font-semibold text-stone-900"
            >
              {activeTab === 'register' ? 'Claim Your Username' : 'Welcome Back'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="rounded-lg p-1.5 text-stone-500 transition-colors hover:bg-stone-200/70 hover:text-stone-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {contextMessage && (
          <div
            data-testid="auth-context-message"
            className="mt-4 rounded-xl border border-[#1E3A8A]/20 bg-[#1E3A8A]/5 px-4 py-3 text-xs font-medium leading-relaxed text-[#1E3A8A]"
          >
            {contextMessage}
          </div>
        )}

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Authentication mode"
          className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-stone-200/70 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'login'}
            onClick={() => {
              setActiveTab('login');
              setError('');
            }}
            className={`rounded-md py-2 text-xs font-semibold transition-colors ${
              activeTab === 'login'
                ? 'bg-white text-stone-900 shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'register'}
            onClick={() => {
              setActiveTab('register');
              setError('');
            }}
            className={`rounded-md py-2 text-xs font-semibold transition-colors ${
              activeTab === 'register'
                ? 'bg-white text-stone-900 shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="auth-username-input"
              className="block text-xs font-semibold text-stone-700"
            >
              Username
            </label>
            <input
              id="auth-username-input"
              type="text"
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={
                activeTab === 'register'
                  ? 'Choose a unique pen name (e.g. ElenaVance)'
                  : 'Enter your username (e.g. Bhargav)'
              }
              className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
            />
            <p className="mt-1.5 text-[11px] text-stone-500">
              {activeTab === 'register'
                ? 'Your username tracks completed chapters, bookmarks, and published stories.'
                : 'Sign in with your username to restore your reading progress and drafts.'}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              data-testid="auth-error-message"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p>{error}</p>
                {activeTab === 'login' && error.toLowerCase().includes('not found') && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('register');
                      setError('');
                    }}
                    className="mt-1 font-semibold underline hover:text-red-900"
                  >
                    Switch to Register tab →
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#1E3A8A] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#172554] disabled:opacity-50"
            >
              {submitting
                ? 'Working...'
                : activeTab === 'register'
                ? 'Create Account'
                : 'Sign In'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
