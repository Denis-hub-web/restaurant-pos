# 🖥️ POS Device Setup Guide
## Complete Kiosk Configuration for Restaurant POS System

### 📋 **Prerequisites**
- Windows 10/11 POS device
- Admin access to the device
- Your restaurant POS application files
- Network connection for backend services

---

## 🚀 **Step 1: Initial Device Preparation**

### 1.1 Clean Windows Installation
```bash
# If starting fresh, install Windows 10/11 Pro or Enterprise
# Enable Windows Kiosk Mode features
```

### 1.2 Install Required Software
```bash
# Install Node.js (for backend services)
# Install a modern web browser (Chrome/Edge)
# Install your restaurant POS application
```

### 1.3 Configure Network
- Connect to your restaurant's WiFi/Ethernet
- Ensure backend server is accessible
- Test network connectivity

---

## 🔒 **Step 2: Kiosk Mode Configuration**

### 2.1 Windows Kiosk Mode Setup
1. **Open Settings** → **Accounts** → **Family & other users**
2. **Add a kiosk account**:
   - Click "Set up a kiosk"
   - Choose "Assigned access"
   - Create new account: `POSUser`
   - Select your POS application as the assigned app

### 2.2 Alternative: Auto-Launch Method
Create a startup script to automatically launch your POS system:

**Create `startup.bat` file:**
```batch
@echo off
cd /d "C:\RestaurantPOS"
start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk --disable-infobars --disable-extensions --disable-plugins --disable-web-security --user-data-dir="C:\POS_Chrome_Data" http://localhost:3000
```

### 2.3 Registry Configuration
**Create `kiosk_setup.reg` file:**
```registry
Windows Registry Editor Version 5.00

[HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Windows\CurrentVersion\Run]
"RestaurantPOS"="C:\\RestaurantPOS\\startup.bat"

[HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Policies\Explorer]
"NoRun"=dword:00000001
"NoClose"=dword:00000001
"NoLogOff"=dword:00000001
"NoSetFolders"=dword:00000001
"NoSetTaskbar"=dword:00000001
"NoFind"=dword:00000001
"NoDesktop"=dword:00000001
```

---

## 🛡️ **Step 3: Security Configuration**

### 3.1 Disable Unnecessary Services
```batch
# Run as Administrator
sc config "TabletInputService" start= disabled
sc config "Fax" start= disabled
sc config "Spooler" start= disabled
sc config "WSearch" start= disabled
```

### 3.2 Block Access to System Functions
**Create `security_policies.bat`:**
```batch
@echo off
echo Configuring POS security policies...

# Disable Task Manager
reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Policies\System" /v DisableTaskMgr /t REG_DWORD /d 1 /f

# Disable Control Panel
reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Policies\Explorer" /v NoControlPanel /t REG_DWORD /d 1 /f

# Disable Windows Key
reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Policies\Explorer" /v NoWinKeys /t REG_DWORD /d 1 /f

# Disable Alt+Tab
reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Policies\Explorer" /v NoAltTab /t REG_DWORD /d 1 /f

# Disable Ctrl+Alt+Del
reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Policies\System" /v DisableCAD /t REG_DWORD /d 1 /f

echo Security policies applied successfully!
pause
```

### 3.3 Create POS User Account
```batch
# Create dedicated POS user
net user POSUser "SecurePassword123!" /add
net localgroup "Users" POSUser /add

# Set account to auto-login
reg add "HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon" /v AutoAdminLogon /t REG_SZ /d 1 /f
reg add "HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon" /v DefaultUserName /t REG_SZ /d POSUser /f
reg add "HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon" /v DefaultPassword /t REG_SZ /d "SecurePassword123!" /f
```

---

## 🎯 **Step 4: Application Configuration**

### 4.1 Install Your Restaurant POS
```bash
# Navigate to your POS application directory
cd C:\RestaurantPOS

# Install dependencies
npm install

# Build the application
npm run build

# Start the backend server
npm run start:backend
```

### 4.2 Configure Auto-Start Services
**Create `pos_service.bat`:**
```batch
@echo off
cd /d "C:\RestaurantPOS"

# Start backend server
start "POS Backend" cmd /k "npm run start:backend"

# Wait for backend to start
timeout /t 10

# Start frontend in kiosk mode
start "POS Frontend" "C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk --disable-infobars --disable-extensions --disable-plugins --disable-web-security --user-data-dir="C:\POS_Chrome_Data" http://localhost:3000
```

### 4.3 Create Windows Service (Optional)
**Install `node-windows` for service management:**
```bash
npm install -g node-windows
```

**Create `pos_service.js`:**
```javascript
const Service = require('node-windows').Service;
const path = require('path');

const svc = new Service({
  name: 'Restaurant POS Service',
  description: 'Restaurant POS System Backend',
  script: path.join(__dirname, 'backend', 'server.js'),
  nodeOptions: [
    '--max_old_space_size=4096'
  ]
});

svc.on('install', function(){
  svc.start();
});

svc.install();
```

---

## 🔧 **Step 5: Hardware Configuration**

### 5.1 Touch Screen Calibration
1. **Open Settings** → **Devices** → **Touch**
2. **Calibrate touch screen** for accurate input
3. **Test touch responsiveness** with your POS interface

### 5.2 Display Settings
```batch
# Set optimal display settings
# Resolution: 1920x1080 (recommended)
# Scaling: 100% (for best performance)
# Orientation: Landscape
```

### 5.3 Power Management
```batch
# Disable sleep mode
powercfg /change -standby-timeout-ac 0
powercfg /change -standby-timeout-dc 0
powercfg /change -hibernate-timeout-ac 0
powercfg /change -hibernate-timeout-dc 0

# Disable screen saver
powercfg /change -monitor-timeout-ac 0
powercfg /change -monitor-timeout-dc 0
```

---

## 🚀 **Step 6: Final Setup & Testing**

### 6.1 Create Master Setup Script
**Create `complete_setup.bat`:**
```batch
@echo off
echo ========================================
echo    Restaurant POS Device Setup
echo ========================================

echo Step 1: Applying security policies...
call security_policies.bat

echo Step 2: Configuring auto-startup...
regedit /s kiosk_setup.reg

echo Step 3: Starting POS services...
call pos_service.bat

echo Step 4: Configuring power settings...
call powercfg /change -standby-timeout-ac 0
call powercfg /change -monitor-timeout-ac 0

echo ========================================
echo    Setup Complete!
echo    Your POS device is ready to use.
echo ========================================
pause
```

### 6.2 Testing Checklist
- [ ] Device boots directly to POS system
- [ ] Touch screen responds accurately
- [ ] Network connectivity works
- [ ] Backend services start automatically
- [ ] Session management works
- [ ] Receipt printing functions
- [ ] No access to Windows desktop
- [ ] Auto-logout after 2.5 minutes works

### 6.3 Emergency Access
**Create emergency access method:**
```batch
# Create emergency admin account
net user Admin "EmergencyAccess123!" /add
net localgroup "Administrators" Admin /add

# Create emergency script to restore normal access
echo @echo off > emergency_restore.bat
echo reg delete "HKCU\Software\Microsoft\Windows\CurrentVersion\Policies\Explorer" /f >> emergency_restore.bat
echo reg delete "HKCU\Software\Microsoft\Windows\CurrentVersion\Policies\System" /f >> emergency_restore.bat
echo echo Emergency access restored! >> emergency_restore.bat
echo pause >> emergency_restore.bat
```

---

## 📱 **Step 7: Maintenance & Updates**

### 7.1 Regular Maintenance
```batch
# Weekly maintenance script
echo Performing weekly maintenance...

# Clear temporary files
del /q /f /s "%temp%\*"
del /q /f /s "C:\POS_Chrome_Data\Default\Cache\*"

# Restart services
net stop "Restaurant POS Service"
net start "Restaurant POS Service"

echo Maintenance complete!
```

### 7.2 Update Process
```batch
# Update script
echo Updating POS system...

# Stop services
net stop "Restaurant POS Service"

# Backup current version
xcopy "C:\RestaurantPOS" "C:\RestaurantPOS_Backup" /E /I

# Update application
# (Copy new files here)

# Restart services
net start "Restaurant POS Service"

echo Update complete!
```

---

## 🔐 **Security Best Practices**

### 8.1 Physical Security
- Mount device securely to prevent theft
- Use cable locks for additional security
- Position in staff-only areas when possible

### 8.2 Network Security
- Use dedicated network segment for POS devices
- Enable firewall rules
- Regular security updates

### 8.3 Access Control
- Strong passwords for all accounts
- Regular password changes
- Monitor access logs

---

## 📞 **Support & Troubleshooting**

### Common Issues:
1. **POS doesn't start automatically**
   - Check startup script in registry
   - Verify file paths are correct

2. **Touch screen not responsive**
   - Recalibrate touch screen
   - Update touch drivers

3. **Network connectivity issues**
   - Check WiFi/Ethernet connection
   - Verify backend server is running

4. **Session timeout issues**
   - Check session service configuration
   - Verify timer settings

### Emergency Procedures:
- Use emergency admin account for access
- Run emergency_restore.bat to restore normal Windows access
- Contact system administrator for support

---

## ✅ **Final Checklist**

Before deploying your POS device:

- [ ] Windows kiosk mode configured
- [ ] POS application auto-starts
- [ ] Security policies applied
- [ ] Touch screen calibrated
- [ ] Network connectivity tested
- [ ] Session management working
- [ ] Receipt printing functional
- [ ] Emergency access configured
- [ ] Maintenance procedures documented
- [ ] Staff training completed

**Your POS device is now ready for restaurant operations!** 🎉






