// Email Service - Nodemailer Integration
const nodemailer = require('nodemailer');

class EmailService {
    constructor(db) {
        this.db = db;
        this.transporter = null;
    }

    // Initialize email transporter with settings from database
    async initializeTransporter() {
        try {
            const settings = this.db.prepare('SELECT * FROM email_settings WHERE id = 1').get();

            if (!settings || !settings.smtp_user || !settings.smtp_password) {
                console.log('Email not configured - SMTP credentials missing');
                return false;
            }

            this.transporter = nodemailer.createTransport({
                host: settings.smtp_host,
                port: settings.smtp_port,
                secure: false, // true for 465, false for other ports
                auth: {
                    user: settings.smtp_user,
                    pass: settings.smtp_password // Google App Password
                }
            });

            return true;
        } catch (error) {
            console.error('Failed to initialize email transporter:', error);
            return false;
        }
    }

    // Test email connection
    async testConnection() {
        if (!this.transporter) {
            await this.initializeTransporter();
        }

        if (!this.transporter) {
            return { success: false, error: 'Email not configured' };
        }

        try {
            await this.transporter.verify();
            return { success: true, message: 'SMTP connection successful' };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // Send email
    async sendEmail(to, subject, htmlContent, alertType = 'general') {
        if (!this.transporter) {
            const initialized = await this.initializeTransporter();
            if (!initialized) {
                return { success: false, error: 'Email service not configured' };
            }
        }

        const settings = this.db.prepare('SELECT * FROM email_settings WHERE id = 1').get();

        try {
            const info = await this.transporter.sendMail({
                from: `"${settings.from_name}" <${settings.from_email}>`,
                to: to,
                subject: subject,
                html: htmlContent
            });

            // Log successful send
            this.db.prepare(`
        INSERT INTO email_log (alert_type, recipient_email, subject, status)
        VALUES (?, ?, ?, 'sent')
      `).run(alertType, to, subject);

            return { success: true, messageId: info.messageId };
        } catch (error) {
            // Log failed send
            this.db.prepare(`
        INSERT INTO email_log (alert_type, recipient_email, subject, status, error_message)
        VALUES (?, ?, ?, 'failed', ?)
      `).run(alertType, to, subject, error.message);

            return { success: false, error: error.message };
        }
    }

    // Get recipients for specific alert type
    getRecipients(alertType) {
        return this.db.prepare(`
      SELECT email, name FROM email_recipients
      WHERE alert_type = ? AND is_active = 1
    `).all(alertType);
    }

    // Send alert to all configured recipients
    async sendAlert(alertType, subject, htmlContent) {
        const recipients = this.getRecipients(alertType);
        const results = [];

        for (const recipient of recipients) {
            const result = await this.sendEmail(recipient.email, subject, htmlContent, alertType);
            results.push({
                email: recipient.email,
                ...result
            });
        }

        return results;
    }

    // Generate email wrapper with branding
    wrapEmailContent(content) {
        return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f3f4f6;">
  <div style="max-width: 600px; margin: 0 auto; background-color: white;">
    <!-- Header -->
    <div style="background: linear-gradient(to right, #3b82f6, #8b5cf6); padding: 30px 20px; text-align: center;">
      <h1 style="color: white; margin: 0; font-size: 28px;">Triple Nine </h1>
      <p style="color: #e0e7ff; margin: 5px 0 0 0; font-size: 14px;">Restaurant POS System</p>
    </div>
    
    <!-- Content -->
    <div style="padding: 30px 20px;">
      ${content}
    </div>
    
    <!-- Footer -->
    <div style="padding: 20px; background-color: #f9fafb; text-align: center; border-top: 1px solid #e5e7eb;">
      <p style="margin: 0; font-size: 12px; color: #6b7280;">
        Triple Nine POS System - Automated Alert<br>
        <span style="font-size: 11px;">This is an automated message, please do not reply</span>
      </p>
    </div>
  </div>
</body>
</html>
    `;
    }
}

module.exports = EmailService;
