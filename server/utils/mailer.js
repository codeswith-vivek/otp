// ============================================
// Email Service - Nodemailer with Gmail SMTP
// ============================================
// Sends OTP verification emails using Gmail's SMTP server
// Requires Gmail App Password (NOT regular password)

const nodemailer = require('nodemailer');

/**
 * Create and configure the Nodemailer transporter
 * Uses Gmail SMTP with App Password authentication
 */
function createTransporter() {
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_APP_PASSWORD,
    },
  });

  return transporter;
}

/**
 * Send OTP verification email to the user
 * @param {string} toEmail - Recipient's email address
 * @param {string} otp - The 6-digit OTP code
 * @returns {Promise<object>} Nodemailer send result
 */
async function sendOTPEmail(toEmail, otp) {
  const transporter = createTransporter();

  // Beautiful HTML email template
  const htmlContent = `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
  </head>
  <body style="margin:0; padding:0; background-color:#0f0f23; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
    <div style="max-width:520px; margin:40px auto; background: linear-gradient(145deg, #1a1a3e, #0f0f23); border-radius:16px; overflow:hidden; border: 1px solid rgba(139, 92, 246, 0.3); box-shadow: 0 20px 60px rgba(0,0,0,0.5);">
      
      <!-- Header -->
      <div style="background: linear-gradient(135deg, #7c3aed, #4f46e5, #2563eb); padding: 32px; text-align: center;">
        <div style="width:56px; height:56px; margin:0 auto 12px; background: rgba(255,255,255,0.2); border-radius:14px; line-height:56px; font-size:28px;">
          🔐
        </div>
        <h1 style="color:#ffffff; margin:0; font-size:22px; font-weight:600; letter-spacing:0.5px;">
          Verification Code
        </h1>
        <p style="color:rgba(255,255,255,0.8); margin:8px 0 0; font-size:14px;">
          Your one-time password is ready
        </p>
      </div>
      
      <!-- Body -->
      <div style="padding: 36px 32px;">
        <p style="color:#e2e8f0; font-size:15px; line-height:1.6; margin:0 0 24px;">
          Hello! You requested a verification code to sign in. Enter this code to continue:
        </p>
        
        <!-- OTP Code Display -->
        <div style="background: linear-gradient(145deg, rgba(124,58,237,0.15), rgba(79,70,229,0.1)); border: 1px solid rgba(139,92,246,0.3); border-radius:12px; padding:24px; text-align:center; margin:0 0 24px;">
          <div style="font-size:36px; font-weight:700; letter-spacing:12px; color:#a78bfa; font-family: 'Courier New', monospace;">
            ${otp}
          </div>
        </div>
        
        <!-- Warning -->
        <div style="background: rgba(245,158,11,0.1); border: 1px solid rgba(245,158,11,0.2); border-radius:8px; padding:14px 16px; margin:0 0 24px;">
          <p style="color:#fbbf24; font-size:13px; margin:0; line-height:1.5;">
            ⏱️ This code expires in <strong>5 minutes</strong>. Do not share this code with anyone.
          </p>
        </div>
        
        <p style="color:#94a3b8; font-size:13px; line-height:1.6; margin:0;">
          If you didn't request this code, you can safely ignore this email. Someone may have entered your email address by mistake.
        </p>
      </div>
      
      <!-- Footer -->
      <div style="padding: 20px 32px; border-top: 1px solid rgba(139,92,246,0.15); text-align:center;">
        <p style="color:#64748b; font-size:12px; margin:0;">
          Sent by OTP Auth System &bull; Secure Passwordless Login
        </p>
      </div>
    </div>
  </body>
  </html>
  `;

  const mailOptions = {
    from: {
      name: 'OTP Auth System',
      address: process.env.GMAIL_USER,
    },
    to: toEmail,
    subject: `🔐 Your Verification Code: ${otp}`,
    html: htmlContent,
    // Plain text fallback for email clients that don't support HTML
    text: `Your OTP verification code is: ${otp}\n\nThis code expires in 5 minutes.\nDo not share this code with anyone.\n\nIf you didn't request this, please ignore this email.`,
  };

  try {
    const result = await transporter.sendMail(mailOptions);
    console.log(`📧 OTP email sent to ${toEmail} (Message ID: ${result.messageId})`);
    return { success: true, messageId: result.messageId };
  } catch (error) {
    console.error(`❌ Failed to send OTP email to ${toEmail}:`, error.message);
    throw new Error(`Email delivery failed: ${error.message}`);
  }
}

/**
 * Verify the SMTP connection is working
 * Call this on server startup to catch config issues early
 */
async function verifyConnection() {
  try {
    const transporter = createTransporter();
    await transporter.verify();
    console.log('📧 Gmail SMTP connection verified successfully');
    return true;
  } catch (error) {
    console.error('❌ Gmail SMTP connection failed:', error.message);
    console.error('💡 Make sure you have set GMAIL_USER and GMAIL_APP_PASSWORD in .env');
    return false;
  }
}

module.exports = {
  sendOTPEmail,
  verifyConnection,
};
