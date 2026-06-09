const express = require('express');
const cors = require('cors');
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');
const net = require('net');
const crypto = require('crypto');

const app = express();
const PORT = 3001;
const PRINTER_IP = process.env.PRINTER_IP || '192.168.1.87';
const PRINTER_PORT = Number(process.env.PRINTER_PORT || 9100);

const PRINTERS = {
  REGULAR: {
    ip: process.env.PRINTER_IP_REGULAR || PRINTER_IP,
    port: Number(process.env.PRINTER_PORT_REGULAR || PRINTER_PORT)
  },
  VIP: {
    ip: process.env.PRINTER_IP_VIP || PRINTER_IP,
    port: Number(process.env.PRINTER_PORT_VIP || PRINTER_PORT)
  },
  KITCHEN: {
    ip: process.env.PRINTER_IP_KITCHEN || PRINTER_IP,
    port: Number(process.env.PRINTER_PORT_KITCHEN || PRINTER_PORT)
  }
};

// Middleware
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.use((req, res, next) => {
  const ts = new Date().toISOString();
  console.log(`[${ts}] ${req.method} ${req.url}`);
  next();
});

app.get('/printers', (req, res) => {
  if (process.platform !== 'win32') {
    return res.status(400).json({ success: false, error: 'This endpoint is only available on Windows' });
  }

  exec(
    'powershell -NoProfile -Command "Get-Printer | Select-Object Name,Default | ConvertTo-Json"',
    (err, stdout, stderr) => {
      if (err) {
        return res.status(500).json({ success: false, error: err.message, details: stderr });
      }

      try {
        const parsed = stdout ? JSON.parse(stdout) : [];
        const list = Array.isArray(parsed) ? parsed : [parsed];
        const def = list.find(p => p && p.Default) || null;
        res.json({
          success: true,
          defaultPrinter: def ? def.Name : null,
          printers: list.map(p => p && p.Name).filter(Boolean)
        });
      } catch (e) {
        res.status(500).json({ success: false, error: 'Failed to parse printer list', details: e.message, raw: stdout });
      }
    }
  );
});

function safeString(value) {
  if (value === undefined || value === null) return '';
  return String(value);
}

function resolveTargetPrinter(body) {
  const target = safeString(body?.target).trim().toUpperCase();

  if (target && PRINTERS[target]) {
    return { target, ip: PRINTERS[target].ip, port: PRINTERS[target].port };
  }

  const printerIp = safeString(body?.printerIp).trim();
  const printerPortRaw = body?.printerPort;
  const printerPort = printerPortRaw === undefined || printerPortRaw === null || String(printerPortRaw).trim() === ''
    ? undefined
    : Number(printerPortRaw);

  if (printerIp && Number.isFinite(printerPort)) {
    return { target: 'CUSTOM', ip: printerIp, port: printerPort };
  }

  return { target: 'REGULAR', ip: PRINTERS.REGULAR.ip, port: PRINTERS.REGULAR.port };
}

function resolveSpoolPrinterName(target) {
  const t = safeString(target?.target || target).trim().toUpperCase();
  if (t === 'VIP') return safeString(process.env.PRINTER_NAME_VIP).trim();
  if (t === 'KITCHEN') return safeString(process.env.PRINTER_NAME_KITCHEN).trim();
  if (t === 'REGULAR') return safeString(process.env.PRINTER_NAME_REGULAR).trim();
  return '';
}

function psQuote(value) {
  return `'${safeString(value).replace(/'/g, "''")}'`;
}

// Print service endpoint
app.post('/print', (req, res) => {
  const requestId = crypto.randomBytes(6).toString('hex');
  const receipt = safeString(req.body?.receipt);
  const target = resolveTargetPrinter(req.body);
  const spoolName = resolveSpoolPrinterName(target);
  const disableNetwork = ['1', 'true', 'yes'].includes(String(process.env.DISABLE_NETWORK_PRINT || '').trim().toLowerCase());

  const trimmed = receipt.replace(/\r/g, '').trim();
  if (!trimmed) {
    return res.status(400).json({
      success: false,
      requestId,
      error: 'Receipt content is required',
      details: 'Body.receipt was empty/blank'
    });
  }

  console.log(`[${requestId}] Target printer: ${target.target} -> ${target.ip}:${target.port}`);
  console.log(`[${requestId}] Receipt chars: ${receipt.length}`);
  console.log(`[${requestId}] Receipt preview: ${trimmed.substring(0, 180)}`);

  const tempFile = path.join(__dirname, `temp-receipt-${requestId}.txt`);
  try {
    fs.writeFileSync(tempFile, receipt, 'utf8');
  } catch (e) {
    console.error(`[${requestId}] Failed to write temp file:`, e.message);
  }

  const cleanup = () => {
    try {
      if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
    } catch (e) {
      console.error(`[${requestId}] Failed to delete temp file:`, e.message);
    }
  };

  const doSystem = () => {
    return printReceipt(tempFile, target, requestId).then(() => {
      res.json({
        success: true,
        requestId,
        method: 'system',
        target: target.target,
        printer: spoolName || 'system-default'
      });
    });
  };

  const doNetwork = () => {
    return sendToNetworkPrinter(receipt, target, requestId).then((netResult) => {
      res.json({
        success: true,
        requestId,
        method: 'network',
        target: target.target,
        printer: `${target.ip}:${target.port}`,
        ...netResult
      });
    });
  };

  const preferSystem = process.platform === 'win32' || Boolean(spoolName) || disableNetwork;

  if (preferSystem) {
    doSystem()
      .catch((sysError) => {
        console.error(`[${requestId}] System printing failed: ${sysError.message}`);

        if (disableNetwork) {
          res.status(500).json({
            success: false,
            requestId,
            error: 'Failed to print receipt',
            systemError: sysError.message
          });
          return;
        }

        doNetwork().catch((netError) => {
          console.error(`[${requestId}] Network printing failed: ${netError.message}`);
          res.status(500).json({
            success: false,
            requestId,
            error: 'Failed to print receipt',
            systemError: sysError.message,
            networkError: netError.message
          });
        });
      })
      .finally(cleanup);
    return;
  }

  doNetwork()
    .catch((netError) => {
      console.error(`[${requestId}] Network printing failed: ${netError.message}`);

      doSystem().catch((sysError) => {
        console.error(`[${requestId}] System printing failed: ${sysError.message}`);
        res.status(500).json({
          success: false,
          requestId,
          error: 'Failed to print receipt',
          networkError: netError.message,
          systemError: sysError.message
        });
      });
    })
    .finally(cleanup);
});

// Direct TCP Network Printing (Silent)
function sendToNetworkPrinter(text, target, requestId) {
  return new Promise((resolve, reject) => {
    const rid = requestId || 'no-request-id';
    const ip = target?.ip || PRINTER_IP;
    const port = Number(target?.port || PRINTER_PORT);

    if (!ip || !Number.isFinite(port)) {
      return reject(new Error('Invalid printer target (ip/port)'));
    }

    const normalized = safeString(text).replace(/\r/g, '');
    const printable = normalized.replace(/[\s\n]+/g, '').trim();
    if (!printable) {
      return reject(new Error('Receipt has no printable characters (only whitespace/newlines)'));
    }

    const client = new net.Socket();

    // Set a timeout for the connection
    client.setTimeout(8000);

    const writeAsync = (buf) => {
      return new Promise((resWrite, rejWrite) => {
        client.write(buf, (err) => {
          if (err) return rejWrite(err);
          resWrite();
        });
      });
    };

    client.connect(port, ip, async () => {
      try {
        console.log(`[${rid}] Connected to printer at ${ip}:${port}`);

        await writeAsync(Buffer.from('\x1b\x40'));
        await writeAsync(Buffer.from('\x1b\x74\x00'));

        let printData = normalized;
        if (!printData.endsWith('\n\n\n')) {
          printData += '\n\n\n';
        }

        const asciiSafe = printData.replace(/[^\x00-\x7F]/g, '?');
        const payload = Buffer.from(asciiSafe, 'ascii');

        await writeAsync(payload);
        await writeAsync(Buffer.from('\x1b\x64\x0a'));
        await writeAsync(Buffer.from('\x1d\x56\x42\x00'));

        client.end();
        resolve({ bytesSent: payload.length, receiptChars: normalized.length });
      } catch (e) {
        client.destroy();
        reject(e);
      }
    });

    client.on('error', (err) => {
      console.error(`[${rid}] Socket Error:`, err.message);
      client.destroy();
      reject(err);
    });

    client.on('timeout', () => {
      console.error(`[${rid}] Socket Timeout`);
      client.destroy();
      reject(new Error('Connection to printer timed out'));
    });

    client.on('close', () => {
      console.log(`[${rid}] Socket closed.`);
    });
  });
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'Print service is running',
    printers: {
      REGULAR: `${PRINTERS.REGULAR.ip}:${PRINTERS.REGULAR.port}`,
      VIP: `${PRINTERS.VIP.ip}:${PRINTERS.VIP.port}`,
      KITCHEN: `${PRINTERS.KITCHEN.ip}:${PRINTERS.KITCHEN.port}`
    },
    timestamp: new Date().toISOString()
  });
});

// Fallback Windows/Unix Print Methods
function printReceipt(filePath, target, requestId) {
  return new Promise((resolve, reject) => {
    if (process.platform === 'win32') {
      const rid = requestId || 'no-request-id';
      const spoolName = resolveSpoolPrinterName(target);

      exec('powershell -NoProfile -Command "Get-Printer | Where-Object { $_.Default -eq $true } | Select-Object -ExpandProperty Name"', (err, stdout) => {
        const defaultPrinter = stdout ? stdout.trim() : 'UNKNOWN';
        console.log(`[${rid}] Fallback: Default printer: "${defaultPrinter}"`);

        const printerArg = spoolName ? ` -Name ${psQuote(spoolName)}` : '';
        if (spoolName) {
          console.log(`[${rid}] Fallback: Using printer by name: "${spoolName}"`);
        }

        exec(`powershell -NoProfile -Command "Get-Content '${filePath}' | Out-Printer${printerArg}"`, (error) => {
          if (error) {
            console.error('PowerShell Out-Printer error:', error.message);
            reject(error);
          } else {
            console.log('Out-Printer command executed successfully.');
            resolve();
          }
        });
      });
    } else {
      console.log('Fallback: Using lp command');
      exec(`lp "${filePath}"`, (error) => {
        if (error) reject(error);
        else resolve();
      });
    }
  });
}

// Start server
app.listen(PORT, () => {
  console.log(`Print service running on http://localhost:${PORT}`);
  console.log(`Targeting printers:`);
  console.log(`  REGULAR: ${PRINTERS.REGULAR.ip}:${PRINTERS.REGULAR.port}`);
  console.log(`  VIP: ${PRINTERS.VIP.ip}:${PRINTERS.VIP.port}`);
  console.log(`  KITCHEN: ${PRINTERS.KITCHEN.ip}:${PRINTERS.KITCHEN.port}`);
});

module.exports = app;

