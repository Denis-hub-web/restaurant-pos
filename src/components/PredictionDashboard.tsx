import React, { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { 
  faClock, faChartLine, faCoins, faLightbulb, 
  faArrowTrendUp, faArrowTrendDown, faStar, faFire,
  faCoffee, faUtensils, faMoon, faSun, faCloudSun,
  faArrowUp, faArrowDown, faPercent, faShoppingCart,
  faGift, faTag, faBullseye, faEye, faUserTie,
  faGraduationCap, faCog, faCalendarAlt, faMinus
} from '@fortawesome/free-solid-svg-icons';
import PredictionService, { PredictionData } from '../services/predictionService';
import { Order, MenuItem } from '../services/dataService';
import { TrendingWaiter } from '../services/predictionService';

interface PredictionDashboardProps {
  orders: Order[];
  menuItems: MenuItem[];
  waiters?: any[];
}

const PredictionDashboard: React.FC<PredictionDashboardProps> = ({ orders, menuItems, waiters = [] }) => {
  const [predictions, setPredictions] = useState<PredictionData | null>(null);
  const [activeTab, setActiveTab] = useState<'time' | 'revenue' | 'trends' | 'waiter'>('time');
  const [currentTimeSlot, setCurrentTimeSlot] = useState('');

  useEffect(() => {
    if (orders.length > 0 && menuItems.length > 0) {
      const predictionService = PredictionService.getInstance();
      const predictionData = predictionService.generatePredictions(orders, menuItems, waiters);
      setPredictions(predictionData);
      setCurrentTimeSlot(predictionService.getCurrentTimeSlot());
    }
  }, [orders, menuItems, waiters]);

  if (!predictions) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Analyzing data for predictions...</p>
        </div>
      </div>
    );
  }

  const getTimeSlotIcon = (timeSlot: string) => {
    if (timeSlot.includes('Breakfast')) return faCoffee;
    if (timeSlot.includes('Lunch')) return faUtensils;
    if (timeSlot.includes('Dinner')) return faMoon;
    if (timeSlot.includes('Late Night')) return faMoon;
    return faCloudSun;
  };

  const getTimeSlotColor = (timeSlot: string) => {
    if (timeSlot.includes('Breakfast')) return 'from-orange-400 to-yellow-500';
    if (timeSlot.includes('Lunch')) return 'from-blue-400 to-cyan-500';
    if (timeSlot.includes('Dinner')) return 'from-purple-400 to-pink-500';
    if (timeSlot.includes('Late Night')) return 'from-indigo-400 to-purple-500';
    return 'from-gray-400 to-gray-500';
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 80) return 'text-green-600 bg-green-100';
    if (confidence >= 60) return 'text-yellow-600 bg-yellow-100';
    return 'text-red-600 bg-red-100';
  };

  const renderTimeBasedPredictions = () => (
    <div className="space-y-6">
      {/* Current Time Highlight */}
      <div className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-2xl p-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-2xl font-bold mb-2">Current Time Slot</h3>
            <p className="text-blue-100 text-lg">{currentTimeSlot}</p>
            <p className="text-blue-200 text-sm">Based on real-time analysis</p>
          </div>
          <div className="w-16 h-16 bg-white/20 rounded-xl flex items-center justify-center">
            <FontAwesomeIcon icon={getTimeSlotIcon(currentTimeSlot)} className="text-3xl" />
          </div>
        </div>
      </div>

      {/* Time Slot Predictions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {predictions.timeBased.map((timeSlot, index) => (
          <div key={index} className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
            <div className={`bg-gradient-to-r ${getTimeSlotColor(timeSlot.timeSlot)} p-4 text-white`}>
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-lg font-bold">{timeSlot.timeSlot}</h4>
                  <p className="text-white/80 text-sm">Expected: {timeSlot.totalExpectedOrders} orders</p>
                </div>
                <FontAwesomeIcon icon={getTimeSlotIcon(timeSlot.timeSlot)} className="text-2xl" />
              </div>
            </div>
            
            <div className="p-4">
              <div className="space-y-3">
                {timeSlot.popularItems.map((item, itemIndex) => (
                  <div key={itemIndex} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex-1">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                          <FontAwesomeIcon icon={faUtensils} className="text-blue-600" />
                        </div>
                        <div>
                          <p className="font-semibold text-gray-800">{item.item.name}</p>
                          <p className="text-sm text-gray-600">{item.reason}</p>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`px-2 py-1 rounded-full text-xs font-bold ${getConfidenceColor(item.confidence)}`}>
                        {item.confidence}%
                      </div>
                      <p className="text-sm text-gray-500 mt-1">{item.expectedOrders} expected</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderRevenueOptimization = () => (
    <div className="space-y-6">
      {/* Upsell Suggestions */}
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
        <div className="bg-gradient-to-r from-green-500 to-emerald-500 p-4 text-white">
          <div className="flex items-center gap-3">
            <FontAwesomeIcon icon={faArrowUp} className="text-2xl" />
            <div>
              <h3 className="text-xl font-bold">Upsell Suggestions</h3>
              <p className="text-green-100 text-sm">Increase revenue with smart recommendations</p>
            </div>
          </div>
        </div>
        
        <div className="p-4">
          <div className="space-y-3">
            {predictions.revenueOptimization.upsellSuggestions.map((suggestion, index) => (
              <div key={index} className="flex items-center justify-between p-4 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg border border-green-200">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                    <FontAwesomeIcon icon={faShoppingCart} className="text-green-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-800">
                      When customers order <span className="text-green-600">{suggestion.baseItem.name}</span>
                    </p>
                    <p className="text-sm text-gray-600">Suggest: <span className="font-medium">{suggestion.suggestedItem.name}</span></p>
                    <p className="text-xs text-gray-500">{suggestion.reason}</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-green-600 font-bold text-lg">
                    +TSH {suggestion.marginIncrease.toFixed(0)}
                  </div>
                  <div className="text-sm text-gray-500">
                    {suggestion.confidence.toFixed(0)}% confidence
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bundle Recommendations */}
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
        <div className="bg-gradient-to-r from-purple-500 to-pink-500 p-4 text-white">
          <div className="flex items-center gap-3">
            <FontAwesomeIcon icon={faGift} className="text-2xl" />
            <div>
              <h3 className="text-xl font-bold">Bundle Recommendations</h3>
              <p className="text-purple-100 text-sm">Create attractive package deals</p>
            </div>
          </div>
        </div>
        
        <div className="p-4">
          <div className="space-y-3">
            {predictions.revenueOptimization.bundleRecommendations.map((bundle, index) => (
              <div key={index} className="p-4 bg-gradient-to-r from-purple-50 to-pink-50 rounded-lg border border-purple-200">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <FontAwesomeIcon icon={faTag} className="text-purple-600" />
                    <span className="font-semibold text-gray-800">Bundle Deal</span>
                  </div>
                  <div className="text-purple-600 font-bold">
                    {bundle.discount}% OFF
                  </div>
                </div>
                
                <div className="flex flex-wrap gap-2 mb-3">
                  {bundle.items.map((item, itemIndex) => (
                    <span key={itemIndex} className="px-3 py-1 bg-white rounded-full text-sm text-gray-700 border">
                      {item.name}
                    </span>
                  ))}
                </div>
                
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Expected Revenue: TSH {bundle.expectedRevenue}</span>
                  <span className="text-purple-600 font-medium">{bundle.popularity}% popularity</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Dynamic Pricing */}
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
        <div className="bg-gradient-to-r from-orange-500 to-red-500 p-4 text-white">
          <div className="flex items-center gap-3">
            <FontAwesomeIcon icon={faBullseye} className="text-2xl" />
            <div>
              <h3 className="text-xl font-bold">Dynamic Pricing Suggestions</h3>
              <p className="text-orange-100 text-sm">Optimize prices based on demand</p>
            </div>
          </div>
        </div>
        
        <div className="p-4">
          <div className="space-y-3">
            {predictions.revenueOptimization.dynamicPricing.map((pricing, index) => (
              <div key={index} className="flex items-center justify-between p-4 bg-gradient-to-r from-orange-50 to-red-50 rounded-lg border border-orange-200">
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${
                    pricing.demandLevel === 'high' ? 'bg-green-100' : 'bg-red-100'
                  }`}>
                    <FontAwesomeIcon 
                      icon={pricing.demandLevel === 'high' ? faArrowTrendUp : faArrowTrendDown} 
                      className={pricing.demandLevel === 'high' ? 'text-green-600' : 'text-red-600'} 
                    />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-800">{pricing.item.name}</p>
                    <p className="text-sm text-gray-600">{pricing.reason}</p>
                    <p className="text-xs text-gray-500 capitalize">{pricing.demandLevel} demand</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="flex items-center gap-2">
                    <span className="text-gray-500 line-through">TSH {pricing.currentPrice}</span>
                    <span className="text-orange-600 font-bold text-lg">
                      TSH {pricing.suggestedPrice}
                    </span>
                  </div>
                  <div className="text-sm text-gray-500">
                    {pricing.suggestedPrice > pricing.currentPrice ? '+' : ''}
                    {((pricing.suggestedPrice - pricing.currentPrice) / pricing.currentPrice * 100).toFixed(1)}%
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  const getPerformanceColor = (performance: string) => {
    switch (performance) {
      case 'excellent': return 'text-green-600 bg-green-100';
      case 'good': return 'text-blue-600 bg-blue-100';
      case 'average': return 'text-yellow-600 bg-yellow-100';
      case 'needs_improvement': return 'text-red-600 bg-red-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'up': return faArrowTrendUp;
      case 'down': return faArrowTrendDown;
      default: return faArrowUp;
    }
  };

  const getTrendColor = (trend: string) => {
    switch (trend) {
      case 'up': return 'text-green-600';
      case 'down': return 'text-red-600';
      default: return 'text-gray-600';
    }
  };

  const renderTrends = () => (
    <div className="space-y-6">
      {/* Trending Waiters */}
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
        <div className="bg-gradient-to-r from-indigo-500 to-purple-500 p-4 text-white">
          <div className="flex items-center gap-3">
            <FontAwesomeIcon icon={faStar} className="text-2xl" />
            <div>
              <h3 className="text-xl font-bold">Top Performing Waiters</h3>
              <p className="text-indigo-100 text-sm">Best performers this period</p>
            </div>
          </div>
        </div>
        
        <div className="p-4">
          <div className="space-y-4">
            {predictions.trendingWaiters.map((waiter, index) => (
              <div key={index} className="flex items-center justify-between p-4 bg-gradient-to-r from-indigo-50 to-purple-50 rounded-lg border border-indigo-200">
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center">
                      <FontAwesomeIcon icon={faUtensils} className="text-indigo-600 text-lg" />
                    </div>
                    <div className="absolute -top-1 -right-1 w-6 h-6 bg-indigo-500 rounded-full flex items-center justify-center">
                      <span className="text-white text-xs font-bold">#{index + 1}</span>
                    </div>
                  </div>
                  <div>
                    <p className="font-semibold text-gray-800">{waiter.waiter.name}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`px-2 py-1 rounded-full text-xs font-bold ${getPerformanceColor(waiter.performance)}`}>
                        {waiter.performance.replace('_', ' ')}
                      </span>
                      <div className="flex items-center gap-1">
                        <FontAwesomeIcon 
                          icon={getTrendIcon(waiter.trend)} 
                          className={`text-xs ${getTrendColor(waiter.trend)}`} 
                        />
                        <span className="text-xs text-gray-500 capitalize">{waiter.trend}</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-indigo-600 font-bold text-lg">
                    TSH {waiter.totalRevenue.toFixed(0)}
                  </div>
                  <div className="text-sm text-gray-500">
                    {waiter.totalOrders} orders • {waiter.recentActivity} recent
                  </div>
                  <div className="text-xs text-gray-400">
                    Avg: TSH {waiter.averageOrderValue.toFixed(0)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Peak Hours */}
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
        <div className="bg-gradient-to-r from-blue-500 to-cyan-500 p-4 text-white">
          <div className="flex items-center gap-3">
            <FontAwesomeIcon icon={faFire} className="text-2xl" />
            <div>
              <h3 className="text-xl font-bold">Peak Hours</h3>
              <p className="text-blue-100 text-sm">Your busiest times</p>
            </div>
          </div>
        </div>
        
        <div className="p-4">
          <div className="flex flex-wrap gap-3">
            {predictions.overallTrends.peakHours.map((hour, index) => (
              <div key={index} className="flex items-center gap-2 px-4 py-2 bg-blue-100 rounded-full">
                <FontAwesomeIcon icon={faClock} className="text-blue-600" />
                <span className="font-semibold text-blue-800">{hour}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Trending Items */}
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
        <div className="bg-gradient-to-r from-green-500 to-emerald-500 p-4 text-white">
          <div className="flex items-center gap-3">
            <FontAwesomeIcon icon={faArrowTrendUp} className="text-2xl" />
            <div>
              <h3 className="text-xl font-bold">Trending Items</h3>
              <p className="text-green-100 text-sm">Most popular items</p>
            </div>
          </div>
        </div>
        
        <div className="p-4">
          <div className="space-y-3">
            {predictions.overallTrends.trendingItems.map((item, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                    <span className="text-green-600 font-bold text-sm">#{index + 1}</span>
                  </div>
                  <div>
                    <p className="font-semibold text-gray-800">{item.name}</p>
                    <p className="text-sm text-gray-600">{item.category}</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-green-600 font-bold">TSH {item.price}</div>
                  <div className="text-sm text-gray-500">High demand</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Declining Items */}
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
        <div className="bg-gradient-to-r from-red-500 to-pink-500 p-4 text-white">
          <div className="flex items-center gap-3">
            <FontAwesomeIcon icon={faArrowTrendDown} className="text-2xl" />
            <div>
              <h3 className="text-xl font-bold">Items Needing Attention</h3>
              <p className="text-red-100 text-sm">Low-performing items</p>
            </div>
          </div>
        </div>
        
        <div className="p-4">
          <div className="space-y-3">
            {predictions.overallTrends.decliningItems.map((item, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-red-100 rounded-full flex items-center justify-center">
                    <FontAwesomeIcon icon={faEye} className="text-red-600 text-sm" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-800">{item.name}</p>
                    <p className="text-sm text-gray-600">{item.category}</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-red-600 font-bold">TSH {item.price}</div>
                  <div className="text-sm text-gray-500">Low demand</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  const renderWaiterPerformance = () => (
    <div className="space-y-6">
      {/* Waiter Performance Predictions */}
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
        <div className="bg-gradient-to-r from-emerald-500 to-teal-500 p-4 text-white">
          <div className="flex items-center gap-3">
            <FontAwesomeIcon icon={faUserTie} className="text-2xl" />
            <div>
              <h3 className="text-xl font-bold">Waiter Performance Rankings</h3>
              <p className="text-emerald-100 text-sm">Top performing waiters with predictions</p>
            </div>
          </div>
        </div>
        
        <div className="p-4">
          <div className="space-y-4">
            {predictions.waiterPerformance.map((waiter, index) => (
              <div key={index} className="bg-gradient-to-r from-gray-50 to-blue-50 rounded-xl p-4 border border-gray-200">
                {/* Simplified Waiter Card */}
                <div className="flex items-center justify-between">
                  {/* Left Side - Rank and Info */}
                  <div className="flex items-center gap-4">
                    {/* Rank Badge */}
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-lg ${
                      waiter.rank === 1 ? 'bg-yellow-500' :
                      waiter.rank === 2 ? 'bg-gray-400' :
                      waiter.rank === 3 ? 'bg-orange-500' :
                      'bg-blue-500'
                    }`}>
                      #{waiter.rank}
                    </div>
                    
                    {/* Waiter Info */}
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-gradient-to-br from-emerald-500 to-teal-500 rounded-lg flex items-center justify-center text-white">
                        <FontAwesomeIcon icon={faUserTie} className="text-lg" />
                      </div>
                      <div>
                        <h4 className="text-lg font-bold text-gray-800">{waiter.waiter.name}</h4>
                        <div className="flex items-center gap-3 text-sm text-gray-600">
                          <span className="flex items-center gap-1">
                            <FontAwesomeIcon icon={faStar} className="text-yellow-500" />
                            {waiter.currentPerformance.rating.toFixed(1)}
                          </span>
                          <span>{waiter.currentPerformance.orders} orders</span>
                          <span>TSH {waiter.currentPerformance.averageOrderValue.toFixed(0)} avg</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Side - Key Metrics */}
                  <div className="text-right">
                    <div className="text-2xl font-bold text-emerald-600">
                      TSH {waiter.currentPerformance.revenue.toFixed(0)}
                    </div>
                    <div className="text-sm text-gray-500">Total Revenue</div>
                    <div className="flex items-center gap-2 mt-1">
                      <FontAwesomeIcon 
                        icon={waiter.trends.revenueTrend === 'increasing' ? faArrowUp : 
                              waiter.trends.revenueTrend === 'decreasing' ? faArrowDown : faMinus} 
                        className={`text-xs ${waiter.trends.revenueTrend === 'increasing' ? 'text-green-500' : 
                                   waiter.trends.revenueTrend === 'decreasing' ? 'text-red-500' : 'text-gray-500'}`} 
                      />
                      <span className="text-xs text-gray-500 capitalize">{waiter.trends.revenueTrend}</span>
                    </div>
                  </div>
                </div>

                {/* Predictions Row */}
                <div className="mt-3 pt-3 border-t border-gray-200">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-4">
                      <span className="text-gray-600">Next 30 days:</span>
                      <span className="font-semibold text-indigo-600">{waiter.predictedPerformance.expectedOrders} orders</span>
                      <span className="font-semibold text-green-600">TSH {waiter.predictedPerformance.expectedRevenue.toFixed(0)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-gray-600">Confidence:</span>
                      <span className="font-semibold text-purple-600">{(waiter.predictedPerformance.confidence * 100).toFixed(0)}%</span>
                    </div>
                  </div>
                </div>

                {/* Top Recommendation */}
                {waiter.recommendations.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-gray-200">
                    <div className="flex items-center gap-2">
                      <FontAwesomeIcon icon={faLightbulb} className="text-yellow-500 text-sm" />
                      <span className="text-sm font-medium text-gray-700">Top Tip:</span>
                      <span className="text-sm text-gray-600">{waiter.recommendations[0].title}</span>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-2xl p-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold mb-2">Smart Predictions</h2>
            <p className="text-indigo-100">AI-powered insights for better restaurant management</p>
          </div>
          <div className="w-16 h-16 bg-white/20 rounded-xl flex items-center justify-center">
            <FontAwesomeIcon icon={faLightbulb} className="text-3xl" />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex bg-gray-100 rounded-xl p-1">
        {[
          { id: 'time', label: 'Time-Based', icon: faClock },
          { id: 'revenue', label: 'Revenue Optimization', icon: faCoins },
          { id: 'trends', label: 'Trends Analysis', icon: faChartLine },
          { id: 'waiter', label: 'Waiter Performance', icon: faUserTie }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-lg font-semibold transition-all duration-200 ${
              activeTab === tab.id
                ? 'bg-white text-indigo-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            <FontAwesomeIcon icon={tab.icon} />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      {activeTab === 'time' && renderTimeBasedPredictions()}
      {activeTab === 'revenue' && renderRevenueOptimization()}
      {activeTab === 'trends' && renderTrends()}
      {activeTab === 'waiter' && renderWaiterPerformance()}
    </div>
  );
};

export default PredictionDashboard;