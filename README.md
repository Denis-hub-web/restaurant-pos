# Offline Restaurant POS System

A complete, fully offline restaurant Point of Sale (POS) system built with React, TypeScript, and Tailwind CSS. This system provides all the functionality of a modern POS system without requiring an internet connection.

## Features

### 🍽️ **Complete POS Functionality**
- **Waiter Interface**: Beautiful, intuitive order-taking interface
- **Menu Management**: Full CRUD operations for menu items
- **Order Processing**: Complete order management with table numbers
- **Receipt Printing**: Automatic receipt generation and printing
- **Session Management**: Secure waiter sessions with timeout warnings

### 📊 **Advanced Analytics & Predictions**
- **Sales Trends**: Beautiful interactive charts showing order trends
- **Time-Based Predictions**: Smart predictions for different time slots
- **Revenue Optimization**: Upsell suggestions and bundle recommendations
- **Dynamic Pricing**: AI-powered pricing suggestions based on demand
- **Waiter Performance**: Trending waiter analysis and performance metrics

### 👥 **Staff Management**
- **Waiter Management**: Add, edit, and manage waiter accounts
- **Login Credentials**: Secure email/password authentication
- **Performance Tracking**: Real-time waiter performance analytics
- **Role-Based Access**: Admin and waiter role separation

### 🏪 **Restaurant Settings**
- **Branding**: Custom restaurant name and logo
- **Currency Support**: Multiple currency options
- **Data Management**: Export/import functionality
- **System Configuration**: Complete system customization

### 🔒 **Security & Session Management**
- **Session Timeouts**: Automatic logout for security
- **Activity Tracking**: User activity monitoring
- **Session Warnings**: Proactive timeout notifications
- **State Persistence**: Resume work after session extension

### 🎨 **Beautiful UI/UX**
- **Modern Design**: Clean, professional interface
- **Responsive Layout**: Works on all screen sizes
- **Interactive Charts**: Beautiful SVG-based analytics
- **Smooth Animations**: Polished user experience
- **Brand Page**: Customizable splash screen

## Technology Stack

- **Frontend**: React 18 with TypeScript
- **Styling**: Tailwind CSS
- **Icons**: FontAwesome
- **Data Storage**: LocalStorage (fully offline)
- **Charts**: Custom SVG-based visualizations
- **State Management**: React Hooks

## Installation

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd off-pos
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Start the development server**:
   ```bash
   npm start
   ```

4. **Build for production**:
   ```bash
   npm run build
   ```

## Usage

### Initial Setup
1. **Admin Login**: Use the default admin credentials to access the system
2. **Restaurant Settings**: Configure your restaurant name, logo, and currency
3. **Add Waiters**: Create waiter accounts with login credentials
4. **Menu Setup**: Add your menu items with categories and prices

### Daily Operations
1. **Waiter Login**: Waiters log in with their credentials
2. **Take Orders**: Use the intuitive POS interface to take orders
3. **Print Receipts**: Automatic receipt printing for each order
4. **Session Management**: System handles session timeouts automatically

### Analytics & Reports
1. **Dashboard**: View real-time sales and order trends
2. **Predictions**: Access AI-powered business insights
3. **Waiter Performance**: Monitor staff performance metrics
4. **Data Export**: Export data for external analysis

## Data Storage

The system uses **localStorage** for all data persistence, making it completely offline:

- **Menu Items**: Stored locally with full CRUD support
- **Orders**: Complete order history with timestamps
- **Waiters**: Staff information and performance data
- **Settings**: Restaurant configuration and preferences
- **Sessions**: User session data and activity tracking

## Key Components

### Core Services
- **DataService**: Manages all data operations (CRUD)
- **RestaurantService**: Handles restaurant settings and branding
- **SessionService**: Manages user sessions and timeouts
- **PredictionService**: Provides AI-powered business insights

### Main Components
- **AdminDashboard**: Complete admin interface with all features
- **POSSystem**: Waiter order-taking interface
- **PredictionDashboard**: Advanced analytics and predictions
- **BrandPage**: Customizable splash screen
- **SessionTimer**: Session countdown and management

## Offline Capabilities

This system is designed to work **completely offline**:

- ✅ No internet connection required
- ✅ All data stored locally
- ✅ Full functionality available offline
- ✅ Automatic data persistence
- ✅ Session management works offline
- ✅ Receipt printing works offline

## Browser Compatibility

- Chrome 80+
- Firefox 75+
- Safari 13+
- Edge 80+

## Production Deployment

### For Kiosk Mode (POS Terminal)
1. Build the application: `npm run build`
2. Serve the `build` folder using a web server
3. Configure the browser to start in kiosk mode
4. Set the application as the default startup page

### For Desktop Application
The system can be packaged as an Electron app for desktop deployment:
```bash
npm install electron electron-builder
npm run electron:build
```

## Data Backup

### Export Data
- Use the admin settings to export all data as JSON
- Data includes menu items, orders, waiters, and settings
- Export can be used for backup or migration

### Import Data
- Import previously exported data
- Useful for setting up new installations
- Maintains data integrity and relationships

## Security Features

- **Session Timeouts**: Automatic logout for security
- **Activity Monitoring**: Track user activity
- **Data Validation**: Input validation and sanitization
- **Local Storage**: No external data transmission
- **Role-Based Access**: Admin and waiter permissions

## Performance

- **Fast Loading**: Optimized React components
- **Efficient Storage**: LocalStorage with smart caching
- **Responsive UI**: Smooth interactions and animations
- **Memory Management**: Efficient data handling
- **Offline Performance**: No network dependencies

## Support

For support and questions:
- Check the documentation
- Review the code comments
- Test in development mode first
- Ensure browser compatibility

## License

This project is licensed under the MIT License.

---

**Built with ❤️ for restaurants that need reliable, offline POS functionality.**