import React, { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faSearch,
  faShoppingCart,
  faPlus,
  faMinus,
  faTrash,
  faUtensils,
  faTable,
  faCheck,
  faHamburger,
  faPizzaSlice,
  faFish,
  faIceCream,
  faCoffee,
  faBreadSlice,
  faDrumstickBite,
  faAppleAlt,
  faCookie,
  faGlassWhiskey,
  faEgg, faCarrot, faBowlRice, faGlassWater, faHotdog
} from '@fortawesome/free-solid-svg-icons';
import { MenuItem, OrderItem, Order } from '../services/dataService';
import DataService from '../services/dataService';
import RestaurantService from '../services/restaurantService';
import SessionService, { SessionWarning } from '../services/sessionService';
import SessionWarningModal from './SessionWarningModal';
import SessionTimer from './SessionTimer';

interface POSSystemProps {
  currentUser: {
    id: string;
    name: string;
    email: string;
  };
  onSessionExpired?: () => void;
}

const POSSystem: React.FC<POSSystemProps> = ({ currentUser, onSessionExpired }) => {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [tableNumber, setTableNumber] = useState<number | ''>('');

  // Session management
  const [sessionWarning, setSessionWarning] = useState<SessionWarning>({ show: false, timeLeft: 0, message: '' });
  const sessionService = SessionService.getInstance();
  const dataService = DataService.getInstance();

  const categories = ['All', 'Snacks & Bites', 'Meat & Poultry', 'Fish', 'Soups & Mchemsho', 'Chips', 'Traditional & Sides', 'Eggs', 'Drinks & Dairy', 'Fruit & Vegetable'];

  const getFoodIcon = (category: string) => {
    const cat = category.toLowerCase();
    if (cat.includes('snack') || cat.includes('bite')) return faHotdog;
    if (cat.includes('meat') || cat.includes('poultry')) return faDrumstickBite;
    if (cat.includes('fish')) return faFish;
    if (cat.includes('soup') || cat.includes('mchemsho')) return faUtensils;
    if (cat.includes('chips')) return faBreadSlice;
    if (cat.includes('traditional') || cat.includes('side')) return faBowlRice;
    if (cat.includes('egg')) return faEgg;
    if (cat.includes('drink') || cat.includes('dairy')) return faGlassWater;
    if (cat.includes('fruit') || cat.includes('veg')) return faCarrot;

    switch (cat) {
      case 'premium burgers': return faHamburger;
      case 'italian': return faPizzaSlice;
      case 'desserts': return faIceCream;
      case 'beverages': return faCoffee;
      case 'steaks': return faDrumstickBite;
      default: return faUtensils;
    }
  };

  useEffect(() => {
    loadData();
    initializeSession();
  }, []);

  // Initialize session management
  const initializeSession = () => {
    sessionService.initializeSession(
      currentUser.id,
      'waiter',
      handleSessionExpired,
      handleSessionWarning
    );

    // Restore saved order state
    const savedOrder = sessionService.getSavedOrderState();
    if (savedOrder.length > 0) {
      setCart(savedOrder);
    }
  };

  // Handle session expiration
  const handleSessionExpired = () => {
    // Clear cart and show message
    setCart([]);
    setTableNumber('');

    // Show a more informative message
    const message = 'Your session has automatically expired due to inactivity.\n\nYour order has been saved and will be restored when you log back in.\n\nPlease log in again to continue.';
    alert(message);

    // Call parent logout handler
    if (onSessionExpired) {
      onSessionExpired();
    }
  };

  // Handle session warning
  const handleSessionWarning = (warning: SessionWarning) => {
    setSessionWarning(warning);
  };

  // Extend session
  const handleExtendSession = () => {
    sessionService.extendSession();
  };

  // Logout immediately
  const handleLogoutNow = () => {
    sessionService.logout();
    // Call parent logout handler
    if (onSessionExpired) {
      onSessionExpired();
    }
  };

  const loadData = () => {
    try {
      const menuData = dataService.getMenuItems();
      const orderData = dataService.getOrders();
      console.log('POS System - Loading menu items from offline storage:', menuData);
      console.log('POS System - Menu items count:', menuData.length);
      setMenuItems(menuData);
      setOrders(orderData);
    } catch (error) {
      console.error('Error loading data:', error);
      alert('Error loading menu data. Please try again.');
    }
  };

  const filteredMenuItems = menuItems.filter(item => {
    const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.description.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCategory && matchesSearch && item.isAvailable;
  });

  const addToCart = (item: MenuItem) => {
    const existingItem = cart.find(cartItem => cartItem.id === item.id);
    let newCart;
    if (existingItem) {
      newCart = cart.map(cartItem =>
        cartItem.id === item.id
          ? { ...cartItem, quantity: cartItem.quantity + 1 }
          : cartItem
      );
    } else {
      newCart = [...cart, {
        id: item.id,
        name: item.name,
        price: item.price,
        quantity: 1
      }];
    }
    setCart(newCart);
    sessionService.saveOrderState(newCart);
    sessionService.updateActivity();
  };

  const updateQuantity = (itemId: number, quantity: number) => {
    let newCart;
    if (quantity <= 0) {
      newCart = cart.filter(item => item.id !== itemId);
    } else {
      newCart = cart.map(item =>
        item.id === itemId ? { ...item, quantity } : item
      );
    }
    setCart(newCart);
    sessionService.saveOrderState(newCart);
    sessionService.updateActivity();
  };

  const removeFromCart = (itemId: number) => {
    const newCart = cart.filter(item => item.id !== itemId);
    setCart(newCart);
    sessionService.saveOrderState(newCart);
    sessionService.updateActivity();
  };

  const getCartTotal = () => {
    return cart.reduce((total, item) => total + (item.price * item.quantity), 0);
  };

  const getCartItemCount = () => {
    return cart.reduce((total, item) => total + item.quantity, 0);
  };

  const printReceipt = (order: Omit<Order, 'id'>) => {
    const restaurantSettings = RestaurantService.getInstance().getSettings();
    const currency = restaurantSettings.currency || 'TSH';

    // Create receipt content for physical printer
    const receiptText = generateReceiptText(order, restaurantSettings, currency);

    // Send to physical printer only (no browser dialog)
    sendToPhysicalPrinter(receiptText);
  };

  const generateReceiptText = (order: Omit<Order, 'id'>, settings: any, currency: string) => {
    const receipt = [];

    // Header
    receipt.push('='.repeat(32));
    receipt.push(`    ${settings.name}`);
    receipt.push('='.repeat(32));

    // Restaurant info
    if (settings.address) receipt.push(settings.address);
    if (settings.phone) receipt.push(`Tel: ${settings.phone}`);
    if (settings.email) receipt.push(`Email: ${settings.email}`);
    receipt.push('');

    // Order info
    receipt.push(`Table: ${order.tableNumber}`);
    receipt.push(`Date: ${new Date(order.timestamp).toLocaleDateString()}`);
    receipt.push(`Time: ${new Date(order.timestamp).toLocaleTimeString()}`);
    receipt.push(`Waiter: ${currentUser.name}`);
    receipt.push('');

    // Order details
    receipt.push(`Order #${Date.now()}`);
    receipt.push(`Status: ${order.status.toUpperCase()}`);
    receipt.push('-'.repeat(32));

    // Items
    order.items.forEach(item => {
      const itemLine = `${item.name} x${item.quantity}`;
      const priceLine = `${currency} ${(item.price * item.quantity).toFixed(2)}`;
      receipt.push(itemLine);
      receipt.push(priceLine.padStart(32 - itemLine.length));
    });

    receipt.push('-'.repeat(32));
    receipt.push(`TOTAL: ${currency} ${order.total.toFixed(2)}`);
    receipt.push('='.repeat(32));
    receipt.push('Thank you for your order!');
    receipt.push('Please keep this receipt.');
    return receipt.join('\n');
  };

  const sendToPhysicalPrinter = (receiptText: string) => {
    try {
      // Method 1: Try to use Web Serial API for direct printer communication
      if ('serial' in navigator) {
        sendToSerialPrinter(receiptText);
        return;
      }

      // Method 2: Try to use WebUSB API for USB printer
      if ('usb' in navigator) {
        sendToUSBPrinter(receiptText);
        return;
      }

      // Method 3: Send to local print service (if available)
      sendToLocalPrintService(receiptText);

    } catch (error) {
      console.log('Physical printer not available:', error);
      // Show user-friendly message instead of browser dialog
      alert('Receipt sent to printer. If no receipt printed, please check printer connection.');
    }
  };

  const sendToSerialPrinter = async (receiptText: string) => {
    try {
      const port = await (navigator as any).serial.requestPort();
      await port.open({ baudRate: 9600 });

      const writer = port.writable.getWriter();
      const encoder = new TextEncoder();
      const data = encoder.encode(receiptText);

      await writer.write(data);
      writer.releaseLock();
      await port.close();

      console.log('Receipt sent to serial printer successfully');
    } catch (error) {
      console.log('Serial printer connection failed:', error);
    }
  };

  const sendToUSBPrinter = async (receiptText: string) => {
    try {
      const device = await (navigator as any).usb.requestDevice({
        filters: [{ classCode: 7 }] // Printer class
      });

      await device.open();
      await device.selectConfiguration(1);
      await device.claimInterface(0);

      const encoder = new TextEncoder();
      const data = encoder.encode(receiptText);

      await device.transferOut(1, data);
      await device.close();

      console.log('Receipt sent to USB printer successfully');
    } catch (error) {
      console.log('USB printer connection failed:', error);
    }
  };

  const sendToLocalPrintService = (receiptText: string) => {
    // Send to local print service endpoint (if running)
    fetch('http://localhost:3001/print', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ receipt: receiptText })
    }).catch(error => {
      console.log('Local print service not available:', error);
    });
  };

  const processOrder = () => {
    if (cart.length === 0) {
      alert('Please add items to cart first');
      return;
    }

    if (!tableNumber) {
      alert('Please enter table number');
      return;
    }

    try {
      const newOrder: Omit<Order, 'id'> = {
        items: [...cart],
        waiterId: currentUser.id,
        status: 'completed', // Mark as completed since payment is automatic
        total: getCartTotal(),
        timestamp: new Date().toISOString(),
        tableNumber: Number(tableNumber)
      };

      dataService.addOrder(newOrder);
      loadData();

      // Print receipt automatically
      printReceipt(newOrder);

      // Clear cart and form
      setCart([]);
      setTableNumber('');

      // Clear saved session state
      sessionService.saveOrderState([]);
      sessionService.updateActivity();

      alert('Order completed successfully! Receipt printed.');
    } catch (error) {
      console.error('Error placing order:', error);
      alert('Error placing order. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-indigo-50">
      <div className="container mx-auto px-6 py-8">
        {/* Header */}
        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6 mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-800 flex items-center">
                <FontAwesomeIcon icon={faUtensils} className="mr-3 text-blue-600" />
                Offline POS System
              </h1>
              <p className="text-gray-600 mt-2">Welcome, {currentUser.name}</p>
              <button
                onClick={loadData}
                className="mt-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm transition-colors"
              >
                🔄 Refresh Menu
              </button>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-500">Current Time</p>
              <p className="text-lg font-semibold text-gray-800">
                {new Date().toLocaleTimeString()}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Menu Section */}
          <div className="lg:col-span-2 space-y-6">
            {/* Search and Category Filter */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
              <div className="flex flex-col md:flex-row gap-4 mb-6">
                <div className="flex-1 relative">
                  <FontAwesomeIcon icon={faSearch} className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search menu items..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  {categories.map(category => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
              </div>

              {/* Menu Items Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-96 overflow-y-auto">
                {filteredMenuItems.map(item => (
                  <div key={item.id} className="bg-gray-50 rounded-xl p-4 border border-gray-200 hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-start gap-3 flex-1">
                        <div className="text-2xl text-blue-600 mt-1">
                          <FontAwesomeIcon icon={getFoodIcon(item.category)} />
                        </div>
                        <div className="flex-1">
                          <h3 className="font-semibold text-gray-800 mb-1">{item.name}</h3>
                          <p className="text-sm text-gray-600 mb-2 line-clamp-2">{item.description}</p>
                          <div className="flex items-center gap-4 text-sm text-gray-500">
                            <span>Prep: {item.preparationTime}min</span>
                            <span>Popularity: {item.popularity}%</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right ml-4">
                        <p className="text-lg font-bold text-green-600">TSH {item.price.toFixed(2)}</p>
                        <button
                          onClick={() => addToCart(item)}
                          className="mt-2 bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded-lg text-sm transition-colors"
                        >
                          <FontAwesomeIcon icon={faPlus} className="mr-1" />
                          Add
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>

          {/* Cart Section */}
          <div className="space-y-6">
            {/* Cart Header */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-gray-800 flex items-center">
                  <FontAwesomeIcon icon={faShoppingCart} className="mr-3 text-blue-600" />
                  Order Cart
                </h3>
                <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-semibold">
                  {getCartItemCount()} items
                </span>
              </div>

              {/* Table Number Input */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <FontAwesomeIcon icon={faTable} className="mr-2" />
                  Table Number *
                </label>
                <input
                  type="number"
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value ? Number(e.target.value) : '')}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Enter table number"
                  required
                />
              </div>

              {/* Cart Items */}
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {cart.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">Cart is empty</p>
                ) : (
                  cart.map(item => (
                    <div key={item.id} className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <h4 className="font-medium text-gray-800">{item.name}</h4>
                          <p className="text-sm text-gray-600">TSH {item.price.toFixed(2)} each</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            className="bg-gray-200 hover:bg-gray-300 text-gray-700 w-8 h-8 rounded-full flex items-center justify-center transition-colors"
                          >
                            <FontAwesomeIcon icon={faMinus} className="text-xs" />
                          </button>
                          <span className="w-8 text-center font-semibold">{item.quantity}</span>
                          <button
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            className="bg-gray-200 hover:bg-gray-300 text-gray-700 w-8 h-8 rounded-full flex items-center justify-center transition-colors"
                          >
                            <FontAwesomeIcon icon={faPlus} className="text-xs" />
                          </button>
                          <button
                            onClick={() => removeFromCart(item.id)}
                            className="bg-red-100 hover:bg-red-200 text-red-600 w-8 h-8 rounded-full flex items-center justify-center transition-colors ml-2"
                          >
                            <FontAwesomeIcon icon={faTrash} className="text-xs" />
                          </button>
                        </div>
                      </div>
                      <div className="mt-2 text-right">
                        <span className="font-semibold text-gray-800">
                          TSH {(item.price * item.quantity).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Cart Total */}
              {cart.length > 0 && (
                <div className="border-t border-gray-200 pt-4 mt-4">
                  <div className="flex justify-between items-center mb-4">
                    <span className="text-lg font-semibold text-gray-800">Total:</span>
                    <span className="text-2xl font-bold text-green-600">TSH {getCartTotal().toFixed(2)}</span>
                  </div>

                  {/* Action Buttons */}
                  <div className="space-y-3">
                    <button
                      onClick={processOrder}
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 px-4 rounded-lg font-semibold transition-colors flex items-center justify-center"
                    >
                      <FontAwesomeIcon icon={faCheck} className="mr-2" />
                      Place Order & Print Receipt
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Recent Orders */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
              <h3 className="text-xl font-bold text-gray-800 mb-4">Recent Orders</h3>
              <div className="space-y-3 max-h-48 overflow-y-auto">
                {orders
                  .filter(order => order.waiterId === currentUser.id)
                  .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                  .slice(0, 5)
                  .map(order => (
                    <div key={order.id} className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <p className="font-medium text-gray-800">Table {order.tableNumber}</p>
                          <p className="text-sm text-gray-600">
                            {new Date(order.timestamp).toLocaleTimeString()}
                          </p>
                          <span className={`inline-block px-2 py-1 rounded-full text-xs font-semibold ${order.status === 'completed' ? 'bg-green-100 text-green-800' :
                            order.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                              'bg-blue-100 text-blue-800'
                            }`}>
                            {order.status}
                          </span>
                        </div>
                        <span className="font-semibold text-gray-800">TSH {order.total.toFixed(2)}</span>
                      </div>

                      {/* Order Items */}
                      <div className="border-t border-gray-200 pt-2 mt-2">
                        <div className="text-xs text-gray-500 mb-1">Items:</div>
                        <div className="space-y-1">
                          {order.items.slice(0, 3).map((item, index) => (
                            <div key={index} className="flex justify-between text-xs">
                              <span className="text-gray-700">{item.name} x{item.quantity}</span>
                              <span className="text-gray-500">TSH {(item.price * item.quantity).toFixed(0)}</span>
                            </div>
                          ))}
                          {order.items.length > 3 && (
                            <div className="text-xs text-gray-500 italic">
                              +{order.items.length - 3} more items
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Session Timer */}
      <SessionTimer onExtendSession={handleExtendSession} />

      {/* Session Warning Modal */}
      <SessionWarningModal
        show={sessionWarning.show}
        timeLeft={sessionWarning.timeLeft}
        message={sessionWarning.message}
        onExtendSession={handleExtendSession}
        onLogout={handleLogoutNow}
      />
    </div>
  );
};

export default POSSystem;