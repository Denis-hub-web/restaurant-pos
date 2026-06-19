import React from 'react';
import { MOCK_MODE } from '../config/api';

const MockModeBanner: React.FC = () => {
  if (!MOCK_MODE) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-[9999] pointer-events-none">
      <div className="mx-auto max-w-3xl mb-3 px-4">
        <div className="rounded-full bg-purple-900/90 backdrop-blur text-white text-center text-xs sm:text-sm font-semibold py-2 px-4 shadow-lg border border-purple-500/40">
          Demo Mode — simulated data only · Admin 111111 · Cashier 222222 · Waiters 333333–555555 · Ghost 999999
        </div>
      </div>
    </div>
  );
};

export default MockModeBanner;
