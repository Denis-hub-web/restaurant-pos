# Restaurant POS Backend API

A Node.js + Express backend API for the Restaurant POS System with JSON file database.

## Features

- 🔐 JWT Authentication
- 📊 Menu Management (CRUD)
- 👥 Waiter Management (CRUD)
- 🛒 Order Management
- 📈 Analytics & Reporting
- 💾 JSON File Database
- 🔒 Role-based Access Control
- 📱 RESTful API

## API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `GET /api/auth/me` - Get current user
- `POST /api/auth/register` - Register new user (admin only)

### Menu Management
- `GET /api/menu` - Get all menu items
- `GET /api/menu/:id` - Get menu item by ID
- `POST /api/menu` - Create menu item (admin only)
- `PUT /api/menu/:id` - Update menu item (admin only)
- `DELETE /api/menu/:id` - Delete menu item (admin only)
- `PATCH /api/menu/:id/toggle` - Toggle availability (admin only)

### Waiter Management
- `GET /api/waiters` - Get all waiters (admin only)
- `GET /api/waiters/:id` - Get waiter by ID
- `POST /api/waiters` - Create waiter (admin only)
- `PUT /api/waiters/:id` - Update waiter
- `DELETE /api/waiters/:id` - Delete waiter (admin only)
- `PATCH /api/waiters/:id/toggle` - Toggle status (admin only)
- `GET /api/waiters/:id/analytics` - Get waiter analytics

### Order Management
- `GET /api/orders` - Get all orders
- `GET /api/orders/:id` - Get order by ID
- `POST /api/orders` - Create order
- `PUT /api/orders/:id` - Update order
- `DELETE /api/orders/:id` - Delete order (admin only)
- `GET /api/orders/waiter/:waiterId` - Get orders by waiter
- `GET /api/orders/status/:status` - Get orders by status
- `PATCH /api/orders/:id/status` - Update order status

### Analytics
- `GET /api/analytics` - Get overall analytics (admin only)
- `GET /api/analytics/sales-trends` - Get sales trends (admin only)
- `GET /api/analytics/waiter-performance` - Get waiter performance (admin only)
- `GET /api/analytics/export` - Export all data (admin only)
- `POST /api/analytics/import` - Import data (admin only)

## Installation

1. Install dependencies:
```bash
npm install
```

2. Start the server:
```bash
# Development mode
npm run dev

# Production mode
npm start
```

## Environment Variables

Create a `.env` file in the backend directory:

```env
PORT=5000
NODE_ENV=development
JWT_SECRET=your-super-secret-jwt-key-change-in-production
```

## Default Credentials

- **Admin**: admin@restaurant.com / admin123
- **Waiter**: sarah@restaurant.com / waiter123

## Data Storage

The API uses JSON files for data storage:
- `data/menu.json` - Menu items
- `data/waiters.json` - Waiter information
- `data/orders.json` - Order history

## Security Features

- JWT token authentication
- Role-based access control
- Rate limiting
- CORS protection
- Helmet security headers
- Input validation

## API Documentation

The API follows RESTful conventions and returns JSON responses with the following structure:

```json
{
  "success": true,
  "message": "Operation successful",
  "data": { ... }
}
```

Error responses:
```json
{
  "error": "Error message"
}
```

## Development

The backend runs on port 5000 by default and is configured to accept requests from the React frontend running on port 3000.






