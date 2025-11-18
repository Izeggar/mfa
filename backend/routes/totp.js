const express = require('express');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const { getUser, saveUser } = require('../db');
const { sendEmail } = require('../config/email');

const router = express.Router();

// Generate TOTP secret and QR
router.post('/register', async (req, res) => {
  const { email } = req.body;
  
  if (!email) {
    return res.status(400).json({ error: 'Email is required' });
  }

  try {
    const secret = speakeasy.generateSecret({ name: `MFA-App (${email})` });

    const user = getUser(email) || {};
    user.totpSecret = secret.base32;
    saveUser(email, user);

    const otpauthUrl = secret.otpauth_url;
    const qr = await QRCode.toDataURL(otpauthUrl);

    // Create email HTML content
    const emailHTML = `
      <html>
        <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #333;">MFA Setup - TOTP Authentication</h2>
          <p>Hello,</p>
          <p>You have requested to set up Two-Factor Authentication (TOTP) for your account.</p>
          
          <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3 style="color: #555;">Setup Instructions:</h3>
            <ol>
              <li>Install an authenticator app like Google Authenticator, Authy, or Microsoft Authenticator</li>
              <li>Scan the QR code below with your authenticator app</li>
              <li>Enter the 6-digit code from your app to complete setup</li>
            </ol>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <h3>QR Code:</h3>
            <img src="${qr}" alt="TOTP QR Code" style="border: 2px solid #ddd; padding: 10px; border-radius: 8px;" />
          </div>

          <div style="background-color: #e8f4f8; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p><strong>Manual Setup Key:</strong></p>
            <p style="font-family: monospace; font-size: 14px; background: white; padding: 10px; border-radius: 4px;">${secret.base32}</p>
            <p style="font-size: 12px; color: #666;">Use this key if you can't scan the QR code</p>
          </div>

          <p style="color: #666; font-size: 12px; margin-top: 30px;">
            If you didn't request this setup, please ignore this email.
          </p>
        </body>
      </html>
    `;

    // Send email with QR code
    const emailResult = await sendEmail(
      email,
      'MFA Setup - TOTP QR Code',
      emailHTML
    );

    if (emailResult.success) {
      res.json({ 
        message: 'QR code sent to your email successfully',
        emailSent: true
        // Don't return the secret or QR code for security
      });
    } else {
      // If email fails, don't send QR code either for security
      console.error('Email sending failed:', emailResult.error);
      res.status(500).json({ 
        emailSent: false,
        emailError: emailResult.error,
        message: 'Failed to send QR code via email'
      });
    }
  } catch (error) {
    console.error('Error in TOTP registration:', error);
    res.status(500).json({ error: 'Failed to generate TOTP setup' });
  }
});

// Verify TOTP
router.post('/verify', (req, res) => {
  const { email, token } = req.body;
  const user = getUser(email);
  if (!user?.totpSecret) return res.status(400).json({ ok: false });

  const verified = speakeasy.totp.verify({
    secret: user.totpSecret,
    encoding: 'base32',
    token
  });

  res.json({ ok: verified });
});

module.exports = router;
