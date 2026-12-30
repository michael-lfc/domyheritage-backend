// src/sms/sms.service.ts
import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import twilio from 'twilio';

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);
  private readonly client: twilio.Twilio;
  private readonly verifyServiceSid: string;

  constructor(private readonly config: ConfigService) {
    const accountSid = this.config.get<string>('twilio.accountSid');
    const authToken = this.config.get<string>('twilio.authToken');
    this.verifyServiceSid =
      this.config.get<string>('twilio.verifyServiceSid') || '';

    this.logger.log(
      `Twilio Account SID: ${accountSid ? `${accountSid.slice(0, 8)}...` : 'NOT LOADED'}`,
    );
    this.logger.log(
      `Twilio Auth Token loaded: ${authToken ? 'YES' : 'NO'}`,
    );
    this.logger.log(
      `Twilio Verify Service SID: ${this.verifyServiceSid || 'NOT LOADED'}`,
    );

    if (!accountSid || !authToken || !this.verifyServiceSid) {
      throw new Error(
        'Twilio configuration is missing — check TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_VERIFY_SERVICE_SID env vars',
      );
    }

    this.client = twilio(accountSid, authToken);
  }

  // Starts a Twilio Verify verification over SMS *or* email. Twilio
  // generates and stores the code itself (trial accounts can't accept a
  // custom code) and delivers it over the requested channel. There is
  // nothing to save in our own DB for this code — checkOtp() below is
  // what confirms it later, for either channel.
  //
  // NOTE: the email channel requires a Mailer to be configured on the
  // Verify Service in the Twilio Console (Verify → your Service →
  // Email Integration), backed by a verified SendGrid sender. Without
  // that, email sends fail the same way an unconfigured SMS Verify
  // Service does.
  async sendOtp(destination: string, channel: 'sms' | 'email' = 'sms'): Promise<void> {
    try {
      await this.client.verify.v2
        .services(this.verifyServiceSid)
        .verifications.create({
          to: destination,
          channel,
        });

      this.logger.log(`Verification code sent to ${destination} via Verify (${channel})`);
    } catch (error: unknown) {
      const twilioError = error as {
        code?: number;
        status?: number;
        message?: string;
        moreInfo?: string;
      };

      this.logger.error(`Failed to send OTP via ${channel} to ${destination}`);
      this.logger.error(
        `Twilio error: code=${twilioError.code ?? 'unknown'}, ` +
          `status=${twilioError.status ?? 'unknown'}, ` +
          `message=${twilioError.message ?? 'unknown'}, ` +
          `moreInfo=${twilioError.moreInfo ?? 'unknown'}`,
      );

      throw new ServiceUnavailableException(
        channel === 'email'
          ? 'Could not send the verification code by email. Please try again or use SMS instead.'
          : 'Could not send the verification code by SMS. Please try again or use email instead.',
      );
    }
  }

  // Asks Twilio whether `code` is the correct, current code for
  // `destination` (a phone number or an email address — Twilio matches
  // on whichever `to` value the code was originally sent to, channel
  // doesn't need to be passed again here). Returns true/false rather
  // than throwing on a wrong code — a wrong code is a normal user-input
  // case, not a service failure.
  //
  // IMPORTANT: Twilio Verify codes are single-use. Once checkOtp() has
  // been called with the correct code, calling it again with that same
  // code returns false (already consumed) — so any flow using this
  // (email OR phone) must do verification and the action it gates
  // (completing registration, resetting a password, etc.) in the SAME
  // call, not as two separate steps.
  async checkOtp(destination: string, code: string): Promise<boolean> {
    try {
      const check = await this.client.verify.v2
        .services(this.verifyServiceSid)
        .verificationChecks.create({
          to: destination,
          code,
        });

      return check.status === 'approved';
    } catch (error: unknown) {
      const twilioError = error as {
        code?: number;
        status?: number;
        message?: string;
        moreInfo?: string;
      };

      this.logger.error(`Failed to check OTP for ${destination}`);
      this.logger.error(
        `Twilio error: code=${twilioError.code ?? 'unknown'}, ` +
          `status=${twilioError.status ?? 'unknown'}, ` +
          `message=${twilioError.message ?? 'unknown'}, ` +
          `moreInfo=${twilioError.moreInfo ?? 'unknown'}`,
      );

      throw new ServiceUnavailableException(
        'Could not verify the code. Please try again.',
      );
    }
  }
}