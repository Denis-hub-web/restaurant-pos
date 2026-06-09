# 🚀 Kiosk Auto-Startup Guide

## 🎯 **Make Your POS System Start Automatically in Kiosk Mode**

This guide shows you how to set up your Restaurant POS System to automatically start in kiosk mode when Windows boots up.

## 📱 **What is Kiosk Mode?**

**Kiosk Mode Features:**
- ✅ **Full-screen experience** - No Chrome UI visible
- ✅ **Maximum security** - Users can't access browser features
- ✅ **Native app appearance** - Looks like a professional POS application
- ✅ **Touch-optimized** - Perfect for restaurant terminals
- ✅ **Auto-startup** - Starts automatically when Windows boots

## 🚀 **Quick Setup Options**

### **Option 1: Enhanced Auto-Startup (Recommended)**
```bash
# Run this script for enhanced auto-startup:
setup_kiosk_autostart_enhanced.bat
```

**Features:**
- ✅ Better timing and error handling
- ✅ Automatic logging
- ✅ Backup and recovery options
- ✅ Windows Service setup option

### **Option 2: Basic Auto-Startup**
```bash
# Run this script for basic auto-startup:
setup_windows_startup.bat
```

**Features:**
- ✅ Simple startup shortcut
- ✅ Automatic kiosk mode launch
- ✅ Basic error handling

### **Option 3: Windows Service (Maximum Reliability)**
```bash
# After running enhanced setup, run:
setup_windows_service.bat
```

**Features:**
- ✅ Runs as Windows Service
- ✅ Maximum reliability
- ✅ Automatic restart on failure
- ✅ Professional deployment

## 🎨 **Visual Experience**

### **What You'll See:**
1. **Windows Boots** → POS System starts automatically
2. **Chrome Launches** → In full-screen kiosk mode
3. **POS System Loads** → Ready for restaurant use
4. **No Chrome UI** → Looks like native application

### **User Experience:**
- **Restaurant Staff**: Just turn on the computer, POS is ready
- **No Manual Steps**: System starts automatically
- **Professional Look**: Full-screen kiosk mode
- **Secure**: Can't access browser features

## 🛠️ **Technical Details**

### **Enhanced Startup Process:**
1. **Windows Boots** → Startup folder executes
2. **Wait 10 seconds** → Let system fully load
3. **Start POS Server** → npm run start-full
4. **Wait 15 seconds** → Let server initialize
5. **Launch Chrome** → In kiosk mode
6. **POS System Ready** → Full-screen application

### **Chrome Kiosk Flags:**
```bash
--kiosk                              # Full-screen kiosk mode
--app=http://localhost:3000          # App mode
--disable-infobars                   # Remove info bars
--disable-session-crashed-bubble     # Remove crash dialogs
--disable-web-security               # Allow local development
--no-first-run                       # Skip first-run setup
--start-maximized                    # Start maximized
--user-data-dir="%TEMP%\POS_Kiosk"   # Isolated profile
--disable-extensions                 # Disable extensions
--disable-plugins                    # Disable plugins
--disable-context-menu               # Disable right-click
--disable-gesture-typing             # Disable gesture typing
--disable-pinch                      # Disable pinch zoom
--disable-sync                       # Disable sync
--disable-translate                  # Disable translate
```

## 🔧 **Setup Instructions**

### **Step 1: Run Enhanced Setup**
```bash
# Double-click or run:
setup_kiosk_autostart_enhanced.bat
```

### **Step 2: Choose Your Method**
- **Basic**: Use startup folder (recommended for most users)
- **Advanced**: Set up as Windows Service (maximum reliability)

### **Step 3: Test the Setup**
- **Restart Windows** to test auto-startup
- **Or run the test option** in the setup script

## 🎯 **Recommended Configuration for Restaurants**

### **For Restaurant POS Terminals:**
1. **Use Enhanced Auto-Startup** for reliability
2. **Set up Windows Service** for maximum uptime
3. **Disable Windows Updates** to prevent interruptions
4. **Use dedicated user account** for POS system
5. **Create regular backups** of the system

### **For Demo/Testing:**
1. **Use Basic Auto-Startup** for simplicity
2. **Keep normal Windows functionality** available
3. **Test regularly** to ensure it works

## 🚨 **Troubleshooting**

### **POS System Doesn't Start Automatically:**
```bash
# Check if shortcut exists:
%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\404 Labs POS System.lnk

# If not, run setup again:
setup_kiosk_autostart_enhanced.bat
```

### **Chrome Doesn't Launch:**
```bash
# Check if Chrome is installed:
where chrome

# Install Chrome if missing:
# Download from: https://www.google.com/chrome/
```

### **Server Doesn't Start:**
```bash
# Check if Node.js is installed:
node --version

# Install dependencies:
npm install

# Start manually:
npm run start-full
```

### **Kiosk Mode Doesn't Work:**
```bash
# Check Chrome flags in the batch file
# Ensure --kiosk flag is present
# Try running manually:
start_pos_kiosk_app.bat
```

## 🔒 **Security Features**

### **Built-in Security:**
- ✅ **Isolated Chrome profile** - Separate from main Chrome
- ✅ **Disabled extensions** - No unwanted add-ons
- ✅ **Disabled plugins** - No Flash, Java, etc.
- ✅ **Disabled sync** - No data sharing
- ✅ **Disabled updates** - Stable version
- ✅ **Hardware binding** - License system

### **Additional Security:**
- ✅ **Windows user account isolation** - Dedicated POS user
- ✅ **Firewall configuration** - Block unnecessary ports
- ✅ **Antivirus exclusion** - Prevent interference
- ✅ **Regular backups** - Data protection

## 📊 **Performance Optimization**

### **Chrome Optimizations:**
- ✅ **Disabled background processes** - Better performance
- ✅ **Disabled unnecessary features** - Faster startup
- ✅ **Optimized for POS use** - Touch-friendly
- ✅ **High-DPI support** - Crisp display

### **System Optimizations:**
- ✅ **Dedicated user account** - Clean environment
- ✅ **Disabled Windows updates** - No interruptions
- ✅ **Optimized startup sequence** - Faster boot
- ✅ **Minimal background processes** - Better performance

## 🎉 **Success Indicators**

### **Auto-Startup Working:**
- ✅ **Windows boots** → POS system starts automatically
- ✅ **Chrome launches** → In full-screen kiosk mode
- ✅ **POS system loads** → Ready for use
- ✅ **No Chrome UI** → Looks like native app

### **Kiosk Mode Working:**
- ✅ **Full-screen experience** - No Chrome UI visible
- ✅ **Touch-optimized interface** - Easy to use
- ✅ **Professional appearance** - Looks like native app
- ✅ **Secure operation** - Can't access browser features

## 🔄 **Maintenance**

### **Regular Tasks:**
- **Check logs** in `autostart.log` for issues
- **Test startup** after Windows updates
- **Backup system** regularly
- **Monitor performance** and stability

### **Backup and Recovery:**
```bash
# Create backup:
backup_pos_system.bat

# Restore from backup:
# Copy backup files to POS directory
# Run setup again if needed
```

## 🚀 **Advanced Options**

### **Windows Service Setup:**
```bash
# For maximum reliability:
setup_windows_service.bat

# This creates a Windows Service that:
# - Starts automatically with Windows
# - Restarts if it crashes
# - Runs in background
# - Professional deployment
```

### **Multiple Monitor Setup:**
```bash
# Edit the batch file to add:
--window-position=1920,0  # Launch on second monitor
```

### **Custom Resolution:**
```bash
# Edit the batch file to add:
--window-size=1920,1080  # Set specific resolution
```

## 🎯 **Best Practices**

### **For Restaurant Owners:**
1. **Use Enhanced Auto-Startup** for reliability
2. **Set up Windows Service** for maximum uptime
3. **Create regular backups** of the system
4. **Train staff** on basic operations
5. **Monitor system** regularly

### **For System Administrators:**
1. **Use Windows Service** for enterprise deployment
2. **Monitor logs** for issues
3. **Regular updates** of the system
4. **Backup data** regularly
5. **Test startup** after changes

## 🚀 **Ready to Launch!**

Your POS system is now configured to start automatically in kiosk mode when Windows boots! The system will:

- **Start automatically** when Windows boots
- **Launch in kiosk mode** for maximum security
- **Look like a native app** with no Chrome UI
- **Be ready for restaurant use** immediately

Perfect for dedicated POS terminals! 🎉

---

**© 2025 404 Labs - Restaurant POS System**
