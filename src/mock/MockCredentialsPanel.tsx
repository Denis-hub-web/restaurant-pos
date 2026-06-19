import React from 'react';
import { MOCK_CREDENTIAL_HINTS } from './mockCredentials';
import { MOCK_MODE } from '../config/api';

interface MockCredentialsPanelProps {
  variant?: 'dark' | 'light';
  compact?: boolean;
}

const MockCredentialsPanel: React.FC<MockCredentialsPanelProps> = ({ variant = 'dark', compact = false }) => {
  if (!MOCK_MODE) return null;

  const isDark = variant === 'dark';

  return (
    <div
      className={`mt-4 rounded-xl border text-left ${
        isDark
          ? 'bg-purple-900/40 border-purple-400/30 text-white'
          : 'bg-purple-50 border-purple-200 text-gray-800'
      } ${compact ? 'p-3' : 'p-4'}`}
    >
      <div className={`text-xs font-black uppercase tracking-wider mb-2 ${isDark ? 'text-purple-200' : 'text-purple-700'}`}>
        Interview Demo — Simulated Data
      </div>
      <p className={`text-xs mb-3 ${isDark ? 'text-white/80' : 'text-gray-600'}`}>
        No backend needed. Use these passcodes to explore every portal:
      </p>
      <div className={`grid gap-1.5 ${compact ? 'text-xs' : 'text-sm'}`}>
        {MOCK_CREDENTIAL_HINTS.map((hint) => (
          <div key={hint.passcode} className="flex items-center justify-between gap-2 font-mono">
            <span className={isDark ? 'text-white/90' : 'text-gray-700'}>{hint.label}</span>
            <span className={`font-bold px-2 py-0.5 rounded ${isDark ? 'bg-white/15 text-yellow-200' : 'bg-purple-100 text-purple-800'}`}>
              {hint.passcode}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default MockCredentialsPanel;
