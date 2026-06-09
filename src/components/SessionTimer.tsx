import React, { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faClock, faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import SessionService from '../services/sessionService';

interface SessionTimerProps {
  onExtendSession: () => void;
}

const SessionTimer: React.FC<SessionTimerProps> = ({ onExtendSession }) => {
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const [isWarning, setIsWarning] = useState<boolean>(false);
  const [isCritical, setIsCritical] = useState<boolean>(false);
  const [isActive, setIsActive] = useState<boolean>(false);
  const sessionService = SessionService.getInstance();

  useEffect(() => {
    const updateTimer = () => {
      const status = sessionService.getSessionStatus();
      setTimeRemaining(status.timeRemaining);
      setIsWarning(status.isWarning);
      setIsCritical(status.isCritical);
      setIsActive(status.isActive);
    };

    // Update immediately
    updateTimer();

    // Update every second
    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, []);

  const formatTime = (milliseconds: number): string => {
    const totalSeconds = Math.ceil(milliseconds / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const getProgressPercentage = (): number => {
    const sessionTimeout = 2.5 * 60 * 1000; // 2.5 minutes
    return Math.max(0, (timeRemaining / sessionTimeout) * 100);
  };

  const getTimerColor = (): string => {
    if (isCritical) return 'text-red-600';
    if (isWarning) return 'text-orange-600';
    return 'text-green-600';
  };

  const getBackgroundColor = (): string => {
    if (isCritical) return 'bg-red-50 border-red-200';
    if (isWarning) return 'bg-orange-50 border-orange-200';
    return 'bg-green-50 border-green-200';
  };

  const getIconColor = (): string => {
    if (isCritical) return 'text-red-600';
    if (isWarning) return 'text-orange-600';
    return 'text-green-600';
  };

  if (timeRemaining <= 0) return null;

  const handleTimerClick = () => {
    if (isWarning) {
      onExtendSession();
    }
  };

  return (
    <div 
      className={`fixed top-4 right-4 z-40 ${getBackgroundColor()} border rounded-lg shadow-lg transition-all duration-300 hover:shadow-xl transform hover:scale-105 cursor-pointer`}
      title={`Session expires in ${formatTime(timeRemaining)}. ${isWarning ? 'Click to extend session.' : 'Session is active.'}`}
      onClick={handleTimerClick}
    >
      <div className="flex items-center gap-3 px-4 py-2">
        {/* Timer Icon */}
        <div className="relative">
          <FontAwesomeIcon 
            icon={isCritical ? faExclamationTriangle : faClock} 
            className={`text-lg ${getIconColor()}`} 
          />
          {isCritical && (
            <div className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
          )}
        </div>

        {/* Timer Display */}
        <div className="flex items-center gap-2">
          <div className="text-center">
            <div className={`text-lg font-bold ${getTimerColor()}`}>
              {formatTime(timeRemaining)}
            </div>
            <div className="text-xs text-gray-500">
              {isCritical ? 'Session expires soon!' : isWarning ? 'Session expires soon!' : 'Session active'}
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-16 h-2 bg-gray-200 rounded-full overflow-hidden">
            <div 
              className={`h-full transition-all duration-1000 ${
                isCritical ? 'bg-red-500' :
                isWarning ? 'bg-orange-500' : 'bg-green-500'
              }`}
              style={{ width: `${getProgressPercentage()}%` }}
            />
          </div>
        </div>

        {/* Extend Button */}
        {isWarning && (
          <button
            onClick={onExtendSession}
            className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded text-sm font-semibold transition-colors flex items-center gap-1"
          >
            <FontAwesomeIcon icon={faClock} className="text-xs" />
            Extend
          </button>
        )}
      </div>
    </div>
  );
};

export default SessionTimer;