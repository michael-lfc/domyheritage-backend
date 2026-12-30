import { Injectable } from '@nestjs/common';
import { MailerService } from '@nestjs-modules/mailer';

@Injectable()
export class MailService {
  constructor(private mailer: MailerService) {}

  // ── OTP EMAILS (sent via SMTP through nodemailer) ────────────
  // These handle email OTPs when config `otp.emailProvider` is 'smtp'
  // (the default) — see AuthService, which branches on that setting.
  // When emailProvider is 'twilio' instead, SmsService.sendOtp(email,
  // 'email') is used here instead of these, going through Twilio
  // Verify's email channel (requires a paid SendGrid plan).
  async sendOtp(email: string, name: string, otp: string): Promise<void> {
    await this.mailer.sendMail({
      to: email,
      subject: 'Verify your Domyheritage account',
      template: 'otp',
      context: { name, otp },
    });
  }

  async sendForgotPasswordOtp(email: string, name: string, otp: string): Promise<void> {
    await this.mailer.sendMail({
      to: email,
      subject: 'Reset your Domyheritage password',
      template: 'reset-password',
      context: { name, otp },
    });
  }

  async sendWelcome(email: string, name: string): Promise<void> {
    await this.mailer.sendMail({
      to: email,
      subject: 'Welcome to Domyheritage!',
      template: 'welcome',
      context: { name },
    });
  }

  // ── 🆕 ACCOUNT DELETION NOTIFICATION ──────────────────────
  async sendAccountDeletionNotification(params: {
    to: string;
    name: string;
    reason: string;
    adminName: string;
    adminEmail: string;
    deletionType: 'soft' | 'hard';
    canReactivate: boolean;
  }): Promise<void> {
    const { to, name, reason, adminName, adminEmail, deletionType, canReactivate } = params;

    const subject =
      deletionType === 'hard'
        ? 'Your Domyheritage Account Has Been Permanently Deleted'
        : 'Your Domyheritage Account Has Been Deactivated';

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #f9f9f9; border-radius: 8px;">
        <div style="background: #fff; padding: 30px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
          <h1 style="color: #d32f2f; margin-bottom: 20px;">Account Deletion Notice</h1>
          
          <p style="font-size: 16px; color: #333;">Dear ${name},</p>
          
          <p style="font-size: 16px; color: #333;">
            Your account on DomyHeritage has been 
            <strong>${deletionType === 'hard' ? 'permanently deleted' : 'deactivated'}</strong> 
            by an administrator.
          </p>

          <div style="background: #f5f5f5; padding: 15px; border-left: 4px solid #d32f2f; margin: 20px 0;">
            <h3 style="margin: 0 0 10px 0; color: #d32f2f;">Deletion Details</h3>
            <p style="margin: 5px 0;"><strong>Reason:</strong> ${reason}</p>
            <p style="margin: 5px 0;">
              <strong>Deletion Type:</strong> 
              ${deletionType === 'hard' ? 'Permanent (Cannot be undone)' : 'Soft (Can be reactivated)'}
            </p>
            <p style="margin: 5px 0;">
              <strong>Deletion Date:</strong> ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
            <p style="margin: 5px 0;"><strong>Admin:</strong> ${adminName} (${adminEmail})</p>
          </div>

          ${canReactivate ? `
          <div style="background: #e8f5e9; padding: 15px; border-left: 4px solid #4caf50; margin: 20px 0;">
            <h3 style="margin: 0 0 10px 0; color: #2e7d32;">Account Reactivation Available</h3>
            <p style="margin: 0; color: #333;">
              Your account has been soft-deleted. You can request reactivation by contacting our support team.
            </p>
            <p style="margin-top: 10px;">
              <a href="mailto:support@domyheritage.com" style="background: #4caf50; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
                Contact Support
              </a>
            </p>
          </div>
          ` : `
          <div style="background: #ffebee; padding: 15px; border-left: 4px solid #d32f2f; margin: 20px 0;">
            <h3 style="margin: 0 0 10px 0; color: #c62828;">Permanent Deletion</h3>
            <p style="margin: 0; color: #333;">
              This deletion is <strong>permanent</strong> and cannot be undone. 
              All your personal data has been removed from our system.
            </p>
          </div>
          `}

          <div style="background: #fff3e0; padding: 15px; border-left: 4px solid #ff9800; margin: 20px 0;">
            <h3 style="margin: 0 0 10px 0; color: #e65100;">Data Privacy Notice</h3>
            <p style="margin: 0; color: #333; font-size: 14px;">
              ${deletionType === 'hard' 
                ? 'All your personal data has been permanently removed from our system as per privacy regulations (GDPR compliance).'
                : 'Your personal data has been anonymized. Your transaction history is preserved for audit purposes as required by financial regulations.'
              }
            </p>
          </div>

          <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 20px 0;" />

          <p style="font-size: 14px; color: #666;">
            If you believe this was a mistake or have any questions, 
            please contact us immediately at:
            <br />
            <strong>support@domyheritage.com</strong>
          </p>

          <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e0e0e0; text-align: center; font-size: 12px; color: #999;">
            <p>&copy; ${new Date().getFullYear()} DomyHeritage. All rights reserved.</p>
            <p>This is an automated message, please do not reply to this email.</p>
          </div>
        </div>
      </div>
    `;

    await this.mailer.sendMail({
      to,
      subject,
      html,
    });
  }
}