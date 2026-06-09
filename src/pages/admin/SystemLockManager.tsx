import React, { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faLock, faUnlock, faShieldAlt, faSyncAlt } from '@fortawesome/free-solid-svg-icons';
import { API_ENDPOINTS } from '../../config/api';

const SystemLockManager: React.FC = () => {
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = async () => {
    try {
      const response = await fetch(`${API_ENDPOINTS.v2}/system/master-lock`);
      const data = await response.json();
      if (data.success) {
        setIsLocked(data.is_locked);
        setError(null);
      }
    } catch (err) {
      setError('Connection Error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const toggleLock = async () => {
    setUpdating(true);
    setError(null);
    try {
      const response = await fetch(`${API_ENDPOINTS.v2}/system/master-lock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isLocked: !isLocked }),
      });
      const data = await response.json();
      if (data.success) {
        setIsLocked(data.is_locked);
      } else {
        setError('Save Failed');
      }
    } catch (err) {
      setError('Network Error');
    } finally {
      setUpdating(false);
    }
  };

  if (loading) return <div className="p-8 text-center text-gray-500 font-bold uppercase tracking-widest">Loading...</div>;

  return (
    <div className="max-w-md mx-auto p-4">
      <div className="bg-white rounded-3xl shadow-2xl p-8 text-center">
        <div className={`w-20 h-20 mx-auto rounded-full flex items-center justify-center text-3xl mb-6 shadow-lg transition-all ${
          isLocked ? 'bg-red-600 text-white' : 'bg-emerald-500 text-white'
        }`}>
          <FontAwesomeIcon icon={isLocked ? faLock : faUnlock} />
        </div>

        <h2 className="text-2xl font-black text-gray-900 mb-2 uppercase italic tracking-tighter">System Access</h2>
        <p className="text-gray-500 text-sm font-bold uppercase tracking-widest mb-8">
          {isLocked ? 'LOGINS ARE CURRENTLY BLOCKED' : 'SYSTEM IS OPEN FOR LOGIN'}
        </p>

        {error && <p className="mb-4 text-red-600 font-bold text-sm uppercase">{error}</p>}

        <button
          onClick={toggleLock}
          disabled={updating}
          className={`w-full py-5 rounded-2xl font-black text-xl uppercase tracking-widest transition-all active:scale-95 shadow-xl ${
            isLocked ? 'bg-emerald-500 hover:bg-emerald-600 text-white' : 'bg-red-600 hover:bg-red-700 text-white'
          } ${updating ? 'opacity-50' : ''}`}
        >
          {updating ? <FontAwesomeIcon icon={faSyncAlt} className="animate-spin" /> : (isLocked ? 'ENABLE LOGINS' : 'BLOCK ALL LOGINS')}
        </button>
      </div>

      <div className="mt-8 text-center px-4">
          <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest leading-relaxed">
            Note: This only affects the login page. Admin logins remain enabled for emergencies.
          </p>
      </div>
    </div>
  );
};

export default SystemLockManager;
