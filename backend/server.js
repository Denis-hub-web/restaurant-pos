const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs').promises;
const http = require('http');
const https = require('https');

// Initialize database
const dbManager = require('./database/db');
dbManager.initialize();

// Import routes
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const ordersRoutes = require('./routes/orders');
const itemsRoutes = require('./routes/items');
const regularRoutes = require('./routes/regular');
const vipRoutes = require('./routes/vip');
const v2Routes = require('./routes/v2');
const adminAnalyticsRoutes = require('./routes/admin_analytics');
const emailRoutes = require('./routes/email');
const cashierRoutes = require('./routes/cashier');
const storeRoutes = require('./routes/store');

// Start business day auto-clear service
const businessDayClear = require('./services/businessDayClear');

const app = express();
const PORT = process.env.PORT || 5000;

// Security middleware
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);

/*
// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use(limiter);
*/

// CORS configuration
app.use(cors());

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  next();
});

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Static files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

app.get('/api/debug-ping', (req, res) => res.json({ success: true, message: 'Server is LIVE and RELOADED' }));

function forwardJsonPost(urlString, payload, timeoutMs) {
  return new Promise((resolve, reject) => {
    let u;
    try {
      u = new URL(urlString);
    } catch (e) {
      reject(new Error('Invalid upstream URL'));
      return;
    }

    const lib = u.protocol === 'https:' ? https : http;
    const body = JSON.stringify(payload || {});
    const opts = {
      protocol: u.protocol,
      hostname: u.hostname,
      port: u.port ? Number(u.port) : (u.protocol === 'https:' ? 443 : 80),
      path: `${u.pathname}${u.search || ''}`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body)
      }
    };

    const req = lib.request(opts, (resp) => {
      const chunks = [];
      resp.on('data', (c) => chunks.push(c));
      resp.on('end', () => {
        resolve({
          statusCode: resp.statusCode || 502,
          headers: resp.headers || {},
          body: Buffer.concat(chunks).toString('utf8')
        });
      });
    });

    req.on('error', reject);
    req.setTimeout(timeoutMs || 25000, () => req.destroy(new Error('timeout')));
    req.write(body);
    req.end();
  });
}

app.post('/api/print', async (req, res) => {
  try {
    const target = String(req.body?.target || 'REGULAR').trim().toUpperCase();

    const routes = {
      REGULAR: process.env.PRINT_ROUTER_REGULAR_URL || 'http://192.168.100.66:3001/print',
      VIP: process.env.PRINT_ROUTER_VIP_URL || 'http://192.168.100.68:3001/print',
      KITCHEN: process.env.PRINT_ROUTER_KITCHEN_URL || 'http://192.168.100.70:3001/print'
    };

    const url = routes[target];
    if (!url) {
      return res.status(400).json({
        success: false,
        error: `No print route configured for target ${target}`
      });
    }

    console.log(`[PRINT ROUTER] target=${target} -> ${url}`);
    const result = await forwardJsonPost(url, req.body || {}, 25000);

    res.status(result.statusCode);
    res.setHeader('Content-Type', result.headers['content-type'] || 'application/json');
    return res.send(result.body);
  } catch (e) {
    console.error('[PRINT ROUTER] Failed:', e && e.message ? e.message : e);
    const msg = e && e.message === 'timeout' ? 'Print routing timed out' : (e && e.message ? e.message : 'Print routing failed');
    return res.status(502).json({ success: false, error: msg });
  }
});

// API Routes
app.use('/api/auth', authRoutes());
app.use('/api/admin', adminRoutes());
app.use('/api/orders', ordersRoutes(dbManager.getDatabase()));
app.use('/api/items', itemsRoutes(dbManager.getDatabase()));
app.use('/api/regular', regularRoutes(dbManager.getDatabase()));
app.use('/api/vip', vipRoutes(dbManager.getDatabase()));
app.use('/api/v2', v2Routes(dbManager.getDatabase()));
app.use('/api/admin', adminAnalyticsRoutes(dbManager.getDatabase()));
app.use('/api/admin/email', emailRoutes(dbManager.getDatabase()));
app.use('/api/cashier', cashierRoutes(dbManager.getDatabase()));
app.use('/api/store', storeRoutes(dbManager.getDatabase()));

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// 404 handler
app.use('*', (req, res) => {
  console.warn('[404]', req.method, req.originalUrl);
  res.status(404).json({ error: 'Route not found' });
});

// Start server - Bind to all network interfaces for LAN access
app.listen(PORT, '0.0.0.0', () => {
  const os = require('os');
  const networkInterfaces = os.networkInterfaces();
  let serverIP = 'localhost';

  // Find the local network IP
  for (const interfaceName in networkInterfaces) {
    const interfaces = networkInterfaces[interfaceName];
    for (const iface of interfaces) {
      // Skip internal and non-IPv4 addresses
      if (iface.family === 'IPv4' && !iface.internal) {
        serverIP = iface.address;
        break;
      }
    }
    if (serverIP !== 'localhost') break;
  }

  console.log('🚀 Restaurant POS Backend running on port ${PORT}');
  console.log('📊 Health check: http://localhost:${PORT}/api/health');
  console.log('🔗 API Base URL: http://localhost:${PORT}/api');
  console.log('');
  console.log('🌐 NETWORK ACCESS:');
  console.log(`   Server IP: ${serverIP}`);
  console.log(`   Local: http://localhost:${PORT}`);
  console.log(`   Network: http://${serverIP}:${PORT}`);
  console.log(`   API: http://${serverIP}:${PORT}/api`);
  console.log('');
  console.log('📱 Access from other devices on your network:');
  console.log(`   Frontend: http://${serverIP}:3000`);
  console.log(`   Backend API: http://${serverIP}:${PORT}`);
});

module.exports = app;






