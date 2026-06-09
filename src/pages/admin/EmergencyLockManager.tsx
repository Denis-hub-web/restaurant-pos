import React from 'react';
import SystemLockManager from './SystemLockManager';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faShieldAlt, faExclamationCircle } from '@fortawesome/free-solid-svg-icons';

const EmergencyLockManager: React.FC = () => {
  return (
    <div className="min-h-screen bg-gray-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-red-600 rounded-3xl shadow-xl mb-6 text-white text-4xl">
            <FontAwesomeIcon icon={faShieldAlt} />
          </div>
          <h1 className="text-5xl font-black text-gray-900 tracking-tight mb-2">Emergency Access Control</h1>
          <p className="text-xl text-gray-600 font-medium max-w-2xl mx-auto italic">
            "Direct System Overhaul Protocol: Active"
          </p>
        </div>

        <div className="bg-white rounded-[2.5rem] shadow-2xl border border-gray-200 overflow-hidden">
          <div className="bg-red-700 p-6 flex items-center justify-center gap-4 text-white">
            <FontAwesomeIcon icon={faExclamationCircle} className="text-2xl animate-pulse" />
            <span className="font-bold tracking-widest uppercase">System Recovery Environment</span>
          </div>
          
          <div className="p-8 md:p-12">
            <SystemLockManager />
          </div>
        </div>

        <div className="mt-12 text-center text-gray-500 font-bold text-sm tracking-widest uppercase">
          &copy; 2026 Triple Nine Vibe Lounge • Security Infrastructure
        </div>
      </div>
    </div>
  );
};

export default EmergencyLockManager;
