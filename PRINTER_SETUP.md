# Physical Receipt Printer Setup

This guide explains how to connect the Restaurant POS system to a physical receipt printer.

## 🖨️ Supported Printer Types

The system supports multiple printer connection methods:

1. **Serial/RS232 Printers** (via Web Serial API)
2. **USB Printers** (via WebUSB API)
3. **Network Printers** (via local print service)
4. **System Default Printer** (via local print service)

## 🚀 Quick Setup

### Option 1: Local Print Service (Recommended)

1. **Install the print service:**
   ```bash
   # Copy the print service files
   cp print-service.js /path/to/your/pos/system/
   cp print-service-package.json /path/to/your/pos/system/package.json
   
   # Install dependencies
   npm install
   ```

2. **Start the print service:**
   ```bash
   npm start
   ```

3. **Configure your printer:**
   - Set your receipt printer as the default printer in your system
   - The service will print silently without any save dialogs

### Option 2: Direct Browser Connection

1. **Enable browser permissions:**
   - Chrome: Go to `chrome://flags/#enable-experimental-web-platform-features`
   - Enable "Experimental Web Platform features"
   - Restart browser

2. **Connect printer:**
   - When placing an order, the browser will ask for printer permission
   - Select your receipt printer from the list
   - **No save dialogs will appear** - direct printing only

## 🔧 Printer Configuration

### For Serial Printers:
- Baud Rate: 9600 (default)
- Data Bits: 8
- Stop Bits: 1
- Parity: None

### For USB Printers:
- Ensure printer is connected and recognized by system
- Install printer drivers if needed

### For Network Printers:
- Configure printer IP address in print service
- Ensure printer is accessible on network

## 📋 Receipt Format

The system generates receipts in this format:

```
================================
    Your Restaurant Name
================================
123 Main Street, City
Tel: +255 123 456 789
Email: info@restaurant.com

Table: 5
Date: 12/25/2024
Time: 2:30:45 PM
Waiter: John Doe

Order #1735123456789
Status: COMPLETED
--------------------------------
Classic Burger x2
                    TSH 49.98
French Fries x1
                    TSH 12.99
Orange Juice x1
                     TSH 4.99
--------------------------------
TOTAL: TSH 67.96
================================
Thank you for your order!
Please keep this receipt.
```

## 🛠️ Troubleshooting

### Print Service Not Working:
1. Check if service is running: `http://localhost:3001/health`
2. Verify printer is connected and powered on
3. Check system default printer settings
4. Review console logs for error messages

### Browser Permissions:
1. Ensure HTTPS is enabled (required for Web Serial/USB APIs)
2. Check browser console for permission errors
3. Try different browsers (Chrome recommended)

### Printer Not Responding:
1. Test printer with other applications
2. Check printer paper and ink levels
3. Verify printer drivers are installed
4. Try different connection methods

## 🔒 Security Notes

- The print service runs on localhost only
- No external network access required
- Receipt data is not stored permanently
- Temporary files are automatically cleaned up

## 📞 Support

If you encounter issues:
1. Check the browser console for error messages
2. Verify printer hardware and connections
3. Test with the print service health endpoint
4. Review system printer settings

## 🎯 Features

- ✅ Automatic receipt printing on order placement
- ✅ Multiple printer connection methods
- ✅ **Silent printing - no save dialogs**
- ✅ Restaurant branding on receipts
- ✅ Real-time order data
- ✅ Cross-platform compatibility
- ✅ Direct physical printer communication
