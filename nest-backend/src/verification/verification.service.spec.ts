import { KycStatus } from '@prisma/client';
import { VerificationService } from './verification.service';

describe('VerificationService – account verification vs KYC verification', () => {
  const baseUser = {
    id: 'user-1',
    kyc_verification_method: 'document',
    kyc_verified_at: null,
    bvn: null,
    bvn_hash: null,
    bvn_last4: null,
    nin: null,
    nin_hash: null,
    nin_last4: null,
    is_verified: true, // Existing email/phone OTP verification flag
    verification_documents: [
      {
        id: 'doc-1',
        document_type: 'international_passport',
        document_purpose: 'primary_identity',
        status: 'pending',
        rejection_reason: null,
        created_at: new Date(),
      },
    ],
  };

  const build = (user: Record<string, unknown>) => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue(user),
      },
      kycCheck: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    const config = {
      get: jest.fn(),
    };

    const dojah = {};
    const uploadService = {};
    const pdfRenderer = {};
    const foreignIdentityRegistry = {};

    return new VerificationService(
      prisma as any,
      config as any,
      dojah as any,
      uploadService as any,
      pdfRenderer as any,
      foreignIdentityRegistry as any,
    );
  };

  it('keeps KYC pending while the document is pending', async () => {
    const result = await build({
      ...baseUser,
      kyc_status: KycStatus.submitted,
    }).getMyVerificationStatus('user-1');

    expect(result.kyc_status).toBe(KycStatus.submitted);
    expect(result.kyc_verified_at).toBeNull();

    // Account verification remains independent from KYC.
    expect(result.is_verified).toBe(true);

    // KYC is not verified.
    expect(result.kyc_status).not.toBe(KycStatus.verified);
  });

  it('keeps KYC rejected when the document was rejected', async () => {
    const result = await build({
      ...baseUser,
      kyc_status: KycStatus.rejected,
    }).getMyVerificationStatus('user-1');

    expect(result.kyc_status).toBe(KycStatus.rejected);
    expect(result.is_verified).toBe(true);
    expect(result.kyc_status).not.toBe(KycStatus.verified);
  });

  it('reports KYC as verified only when kyc_status is verified', async () => {
    const result = await build({
      ...baseUser,
      kyc_status: KycStatus.verified,
      kyc_verified_at: new Date(),
    }).getMyVerificationStatus('user-1');

    expect(result.kyc_status).toBe(KycStatus.verified);
    expect(result.kyc_verified_at).toBeInstanceOf(Date);

    // The account verification flag remains independent.
    expect(result.is_verified).toBe(true);
  });

  it('does not report KYC as verified for an unverified account', async () => {
    const result = await build({
      ...baseUser,
      is_verified: false,
      kyc_status: KycStatus.pending,
    }).getMyVerificationStatus('user-1');

    expect(result.is_verified).toBe(false);
    expect(result.kyc_status).toBe(KycStatus.pending);
    expect(result.kyc_status).not.toBe(KycStatus.verified);
  });
});
