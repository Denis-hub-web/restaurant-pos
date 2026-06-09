# Restaurant POS System - Auto-Startup Installation Guide

## Overview
This guide will help you set up the Restaurant POS System to automatically start when your PC boots up.

## Prerequisites
- Windows 10/11
- Node.js installed
- Restaurant POS System properly installed in `C:\7eleven\restaurant-pos\off-pos`

## Installation Steps

### Step 1: Verify Installation
1. Make sure the POS system is installed in: `C:\7eleven\restaurant-pos\off-pos`
2. Verify Node.js is installed by opening Command Prompt and typing: `node --version`
3. Verify npm is available by typing: `npm --version`

### Step 2: Run Auto-Startup Setup
1. **Right-click** on `setup_auto_startup.bat`
2. Select **"Run as administrator"**
3. Follow the on-screen instructions
4. The script will create a startup shortcut automatically

### Step 3: Test the Setup
1. Restart your computer
2. The POS system should automatically start after Windows boots
3. Your default browser should open to `http://localhost:3000`

## Manual Setup (Alternative Method)

If the automatic setup doesn't work, you can set it up manually:

### Method 1: Startup Folder
1. Press `Win + R`, type `shell:startup`, and press Enter
2. Copy `pos_auto_startup.bat` to this folder
3. Rename it to `Restaurant POS System.bat`

### Method 2: Task Scheduler
1. Open Task Scheduler (`Win + R`, type `taskschd.msc`)
2. Click "Create Basic Task"
3. Name: "Restaurant POS System"
4. Trigger: "When the computer starts"
5. Action: "Start a program"
6. Program: `C:\7eleven\restaurant-pos\off-pos\pos_auto_startup.bat`

## Files Included

- `pos_auto_startup.bat` - Main startup script with error handling
- `start_pos_system.bat` - Simple startup script
- `setup_auto_startup.bat` - Automatic setup script
- `AUTO_STARTUP_INSTALLATION_GUIDE.md` - This guide

## Troubleshooting

### System Doesn't Start Automatically
1. Check if the shortcut exists in the Startup folder
2. Verify the file paths are correct
3. Check the startup log: `C:\7eleven\restaurant-pos\off-pos\startup.log`

### Browser Doesn't Open
1. Make sure your default browser is set correctly
2. Check if Windows Firewall is blocking the application
3. Verify the server is running on port 3000

### Node.js Errors
1. Reinstall Node.js from https://nodejs.org
2. Make sure Node.js is added to your system PATH
3. Restart your computer after installation

### Permission Errors
1. Make sure you're running the setup script as administrator
2. Check if antivirus software is blocking the scripts
3. Add the POS system folder to antivirus exclusions

## Disabling Auto-Startup

To disable auto-startup:
1. Press `Win + R`, type `shell:startup`
2. Delete the "Restaurant POS System.lnk" file
3. Restart your computer to confirm it's disabled

## Log Files

The system creates a log file at: `C:\7eleven\restaurant-pos\off-pos\startup.log`

This log contains:
- Startup timestamps
- Error messages
- System status information

## Support

If you encounter any issues:
1. Check the startup log file
2. Verify all prerequisites are met
3. Try running the startup script manually first
4. Contact system administrator for assistance

## Security Notes

- The system runs with user privileges (not administrator)
- Only starts when the user logs in
- Can be easily disabled if needed
- No system files are modified

---

**Note**: This setup is designed for dedicated POS terminals. For shared computers, consider using Task Scheduler with specific user accounts.
