// Email Management Routes
const express = require('express');
const EmailService = require('../services/emailService');

module.exports = (db) => {
    const router = express.Router();
    const emailService = new EmailService(db);

    // ========================================
    // 1. EMAIL SETTINGS
    // ========================================

    /**
     * GET /api/admin/email/settings
     * Get current email configuration
     */
    router.get('/settings', (req, res) => {
        try {
            const settings = db.prepare('SELECT * FROM email_settings WHERE id = 1').get();

            // Don't expose password
            if (settings) {
                delete settings.smtp_password;
            }

            res.json({ success: true, settings });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * PUT /api/admin/email/settings
     * Update email configuration
     */
    router.put('/settings', async (req, res) => {
        try {
            const { smtp_user, smtp_password, from_email, from_name } = req.body;

            const updateQuery = db.prepare(`
        UPDATE email_settings 
        SET smtp_user = ?, smtp_password = ?, from_email = ?, from_name = ?, 
            is_configured = 1, updated_at = CURRENT_TIMESTAMP
        WHERE id = 1
      `);

            updateQuery.run(smtp_user, smtp_password, from_email, from_name);

            // Reinitialize transporter
            await emailService.initializeTransporter();

            res.json({ success: true, message: 'Email settings updated successfully' });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * POST /api/admin/email/test-connection
     * Test SMTP connection
     */
    router.post('/test-connection', async (req, res) => {
        try {
            const result = await emailService.testConnection();
            res.json(result);
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // ========================================
    // 2. RECIPIENTS MANAGEMENT
    // ========================================

    /**
     * GET /api/admin/email/recipients
     * Get all email recipients
     */
    router.get('/recipients', (req, res) => {
        try {
            const recipients = db.prepare(`
        SELECT * FROM email_recipients ORDER BY alert_type, email
      `).all();

            res.json({ success: true, recipients });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * POST /api/admin/email/recipients
     * Add new recipient
     */
    router.post('/recipients', (req, res) => {
        try {
            const { alert_type, email, name } = req.body;

            const insert = db.prepare(`
        INSERT INTO email_recipients (alert_type, email, name)
        VALUES (?, ?, ?)
      `);

            const result = insert.run(alert_type, email, name);

            res.json({
                success: true,
                message: 'Recipient added successfully',
                id: result.lastInsertRowid
            });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * DELETE /api/admin/email/recipients/:id
     * Remove recipient
     */
    router.delete('/recipients/:id', (req, res) => {
        try {
            db.prepare('DELETE FROM email_recipients WHERE id = ?').run(req.params.id);
            res.json({ success: true, message: 'Recipient removed successfully' });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // ========================================
    // 3. ALERT CONFIGURATION
    // ========================================

    /**
     * GET /api/admin/email/alerts
     * Get all alert configurations
     */
    router.get('/alerts', (req, res) => {
        try {
            const alerts = db.prepare('SELECT * FROM email_alerts').all();
            res.json({ success: true, alerts });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * PUT /api/admin/email/alerts/:type
     * Update alert configuration
     */
    router.put('/alerts/:type', (req, res) => {
        try {
            const { enabled, schedule_time, threshold_value } = req.body;

            db.prepare(`
        UPDATE email_alerts 
        SET enabled = ?, schedule_time = ?, threshold_value = ?, updated_at = CURRENT_TIMESTAMP
        WHERE alert_type = ?
      `).run(enabled, schedule_time, threshold_value, req.params.type);

            res.json({ success: true, message: 'Alert configuration updated' });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // ========================================
    // 4. EMAIL SENDING
    // ========================================

    /**
     * POST /api/admin/email/send-test/:type
     * Send test email for specific alert type
     */
    router.post('/send-test/:type', async (req, res) => {
        try {
            const alertType = req.params.type;
            const testEmail = req.body.email || 'ispaceventure@gmail.com';

            let htmlContent = '';
            let subject = '';

            // Generate test content based on alert type
            switch (alertType) {
                case 'low_stock':
                    subject = '⚠️ Low Stock Alert - Test';
                    htmlContent = `
            <h2 style="color: #dc2626;">⚠️ Low Stock Alert (Test)</h2>
            <p>This is a test email for low stock alerts.</p>
            <div style="background: #fee2e2; border-left: 4px solid #dc2626; padding: 15px; margin: 20px 0;">
              <strong style="font-size: 18px;">Serengeti Lite</strong><br>
              Category: BEER<br>
              Terminal: REGULAR<br>
              <strong style="color: #dc2626;">Current Stock: 5 items</strong><br>
              Stock Threshold: 10 items
            </div>
            <p>This is how you'll be notified when items run low.</p>
          `;
                    break;

                case 'daily_summary':
                    subject = '📊 Daily Sales Summary - Test';
                    htmlContent = `
            <h2 style="color: #3b82f6;">📊 Daily Sales Summary (Test)</h2>
            <div style="background: #dbeafe; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <h3 style="margin-top: 0; color: #1e40af;">Total Revenue</h3>
              <p style="font-size: 32px; margin: 10px 0; color: #1e40af;"><strong>Tsh 450,000</strong></p>
              <p style="color: #10b981;">+15.2% vs yesterday</p>
            </div>
            <p>This is a sample of your daily sales summary email.</p>
          `;
                    break;

                default:
                    subject = 'Test Email from Triple Nine POS';
                    htmlContent = '<h2>Test Email</h2><p>Your email system is configured correctly!</p>';
            }

            const wrappedContent = emailService.wrapEmailContent(htmlContent);
            const result = await emailService.sendEmail(testEmail, subject, wrappedContent, alertType);

            res.json(result);
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // ========================================
    // 5. EMAIL LOG
    // ========================================

    /**
     * GET /api/admin/email/logs
     * Get email sending history
     */
    router.get('/logs', (req, res) => {
        try {
            const { limit = 50 } = req.query;

            const logs = db.prepare(`
        SELECT * FROM email_log 
        ORDER BY sent_at DESC 
        LIMIT ?
      `).all(limit);

            res.json({ success: true, logs });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    return router;
};
