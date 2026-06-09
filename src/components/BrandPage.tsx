import React, { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faUtensils } from '@fortawesome/free-solid-svg-icons';
import RestaurantService from '../services/restaurantService';

interface BrandPageProps {
  onContinue: () => void;
}

const BrandPage: React.FC<BrandPageProps> = ({ onContinue }) => {
  const [restaurantSettings, setRestaurantSettings] = useState(RestaurantService.getInstance().getSettings());
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Simulate loading time for brand page
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 1500);

    return () => clearTimeout(timer);
  }, []);

  const handleContinue = () => {
    onContinue();
  };

  return (
    <div className="min-h-screen bg-white flex items-center justify-center">
      {/* Clean Background with Logo Pattern */}
      {restaurantSettings.logo && (
        <div 
          className="absolute inset-0 opacity-5"
          style={{
            backgroundImage: `url(${restaurantSettings.logo})`,
            backgroundRepeat: 'repeat',
            backgroundSize: '150px 150px',
            backgroundPosition: '0 0'
          }}
        />
      )}

      {/* Main Content */}
      <div className="relative z-10 text-center max-w-2xl mx-auto px-6">
        {/* Logo Section */}
        <div className="mb-16">
          {restaurantSettings.logo ? (
            <div className="w-32 h-32 mx-auto mb-8 bg-white rounded-2xl shadow-lg flex items-center justify-center border border-gray-100">
              <img 
                src={restaurantSettings.logo} 
                alt={`${restaurantSettings.name} Logo`}
                className="w-24 h-24 object-contain"
              />
            </div>
          ) : (
            <div className="w-32 h-32 bg-gradient-to-br from-blue-600 to-purple-600 rounded-2xl mx-auto mb-8 flex items-center justify-center text-4xl text-white shadow-lg">
              <FontAwesomeIcon icon={faUtensils} />
            </div>
          )}
        </div>

        {/* Restaurant Name */}
        <h1 className="text-5xl md:text-6xl font-bold text-gray-800 mb-6">
          {restaurantSettings.name || 'Offline Restaurant POS'}
        </h1>

        {/* Subtitle */}
        <p className="text-xl text-gray-600 mb-16 font-medium">
          Professional Point of Sale System - Works Completely Offline
        </p>

        {/* Loading/Continue Section */}
        {isLoading ? (
          <div className="flex flex-col items-center space-y-4">
            <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            <span className="text-gray-600 font-medium">Loading System...</span>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Welcome Message */}
            <div className="bg-gray-50 rounded-xl p-8 border border-gray-200">
              <h2 className="text-2xl font-bold text-gray-800 mb-4">Welcome to Your Offline POS System</h2>
              <p className="text-gray-600 text-lg leading-relaxed">
                Your professional restaurant management solution is ready. 
                This system works completely offline - no internet connection required.
                Click below to access the login screen and start managing your business.
              </p>
            </div>

            {/* Continue Button */}
            <button
              onClick={handleContinue}
              className="bg-blue-600 hover:bg-blue-700 text-white py-4 px-12 rounded-xl font-semibold text-xl transition-colors duration-200 shadow-lg hover:shadow-xl"
            >
              Continue to Login
            </button>
          </div>
        )}

        {/* Footer Info */}
        <div className="mt-16 text-center">
          <p className="text-gray-500 text-sm">
            © 2025 Offline Restaurant POS System
          </p>
          <p className="text-gray-400 text-xs mt-2">
            Built with React, TypeScript & Tailwind CSS - Works Completely Offline
          </p>
        </div>
      </div>
    </div>
  );
};

export default BrandPage;