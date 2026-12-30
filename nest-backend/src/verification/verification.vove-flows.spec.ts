import { BadRequestException, ConflictException, ServiceUnavailableException } from '@nestjs/common';
import { DocumentTypeDto } from './dto/upload-document.dto';
import { VerificationService } from './verification.service';

const JPEG = Buffer.from([0xff, 0xd8, 0xff]);
const SECRET = 'k'.repeat(32);

describe('VerificationService – VOVE ID flows', () => {
  const future = new Date(Date.now() + 60_000);

  const build = (opts: { sessionOverrides?: Record<string, unknown>; providerOverrides?: Record<string, unknown> } = {}) => {
    const tx = {
      user: { update: jest.fn().mockResolvedValue({}) },
      verificationDocument: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma: any = {
      user: {
        findUnique: jest.fn().mockResolvedValue({ id: 'user-1', first_name: 'Ada', last_name: 'Obi', bvn: null, bvn_hash: null, nin: null, nin_hash: null, date_of_birth: new Date('1990-08-01'), nationality: 'NG' }),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      kycCheck: { findFirst: jest.fn().mockResolvedValue(null) },
      verificationDocument: {
        create: jest.fn().mockResolvedValue({
          id: 'doc-1', document_type: 'international_passport', document_purpose: 'primary_identity',
          status: 'pending', mime_type: 'image/jpeg', file_size: 3, created_at: new Date(), storage_object_id: 'obj-1',
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      kycSdkSession: {
        create: jest.fn().mockResolvedValue({}),
        findUnique: jest.fn().mockResolvedValue({
          id: 'sdk-row', user_id: 'user-1', kind: 'document_capture', provider: 'vove',
          session_reference: 'session-ref-12345678', provider_session_id: 'session-ref-12345678',
          status: 'issued', expires_at: future, ...opts.sessionOverrides,
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn(async (fn: any) => fn(tx)),
    };
    const provider: any = {
      providerName: 'vove',
      providerFor: () => 'vove',
      isEnabled: jest.fn(() => false),
      livenessMode: jest.fn(() => 'off'),
      documentCaptureEnabled: jest.fn(() => true),
      documentAutoPass: jest.fn(() => false),
      sdkConfig: jest.fn(() => ({ public_key: 'pub', public_merchant_key: 'pub', environment: 'Sandbox', sandbox: true })),
      lookup: jest.fn().mockResolvedValue({ first_name: 'Ada', middle_name: '', last_name: 'Obi' }),
      findForeignRoute: jest.fn().mockReturnValue(undefined),
      lookupForeign: jest.fn(),
      createLivenessSession: jest.fn().mockResolvedValue({ sessionId: 'live-ref', sessionToken: 'tok' }),
      getIdentityRecord: jest.fn(),
      fetchProviderImage: jest.fn().mockResolvedValue(JPEG),
      screenAml: jest.fn(),
      ...opts.providerOverrides,
    };
    const upload: any = {
      uploadPrivateDocument: jest.fn().mockResolvedValue({
        storage_object_id: 'obj-1', storage_format: 'jpg', storage_resource_type: 'image', mime_type: 'image/jpeg', file_size: 3,
      }),
      deletePrivateFile: jest.fn(),
    };
    const config: any = { get: jest.fn((k: string) => (k === 'KYC_HASH_SECRET' ? SECRET : undefined)) };
    const service = new VerificationService(prisma, config, provider, upload, {} as any);
    const saveCheck = jest.spyOn(service as any, 'saveCheck').mockResolvedValue(undefined);
    jest.spyOn(service as any, 'ensureMethod').mockResolvedValue(undefined);
    jest.spyOn(service as any, 'recomputeKycStatus').mockResolvedValue('submitted');
    jest.spyOn(service as any, 'findRetainedIdentity').mockResolvedValue(null);
    return { service, prisma, provider, upload, tx, saveCheck };
  };

  describe('BVN / NIN', () => {
    it('verifies a NIN through the provider and stores only a hash and last four digits', async () => {
      const { service, provider, tx } = build();
      const result = await service.verifyNin('user-1', { nin: '12345678901' } as any);
      expect(provider.lookup).toHaveBeenCalledWith('nin', '12345678901');
      expect(result.message).toBe('NIN verified successfully');
      const data = tx.user.update.mock.calls[0][0].data;
      expect(data.nin_last4).toBe('8901');
      expect(data.nin_hash).toMatch(/^[0-9a-f]{64}$/);
      expect(JSON.stringify(tx.user.update.mock.calls)).not.toContain('12345678901');
    });

    it('rejects when the registry name does not match the account name', async () => {
      const { service, tx } = build({ providerOverrides: { lookup: jest.fn().mockResolvedValue({ first_name: 'Someone', middle_name: '', last_name: 'Else' }) } });
      await expect(service.verifyBvn('user-1', { bvn: '12345678901' } as any)).rejects.toBeInstanceOf(BadRequestException);
      expect(tx.user.update).not.toHaveBeenCalled();
    });

    it('does not call the provider when the number belongs to another account', async () => {
      const { service, prisma, provider } = build();
      prisma.user.findFirst.mockResolvedValue({ id: 'other-user' });
      await expect(service.verifyBvn('user-1', { bvn: '12345678901' } as any)).rejects.toBeInstanceOf(ConflictException);
      expect(provider.lookup).not.toHaveBeenCalled();
    });

    it('surfaces a provider outage without saving anything', async () => {
      const { service, tx } = build({ providerOverrides: { lookup: jest.fn().mockRejectedValue(new ServiceUnavailableException()) } });
      await expect(service.verifyNin('user-1', { nin: '12345678901' } as any)).rejects.toBeInstanceOf(ServiceUnavailableException);
      expect(tx.user.update).not.toHaveBeenCalled();
    });
  });

  describe('foreign identity', () => {
    const dto = { country_code: 'GH', identity_type: 'ghana_card', identity_number: 'GHA-000000000-0' } as any;
    const route = { country_code: 'GH', identity_type: 'ghana_card', registry: 'CARD', path: '/v2/sessions', method: 'POST' };

    it('asks for a document upload when no route is configured', async () => {
      const { service, provider } = build();
      const result: any = await service.verifyForeignIdentity('user-1', dto);
      expect(result).toMatchObject({ verified: false, fallback_required: true });
      expect(provider.lookupForeign).not.toHaveBeenCalled();
    });

    it('verifies when the registry record is verified and the names match', async () => {
      const { service } = build({ providerOverrides: {
        findForeignRoute: jest.fn().mockReturnValue(route),
        lookupForeign: jest.fn().mockResolvedValue({ passed: true, first_name: 'Ada', last_name: 'Obi' }),
      } });
      jest.spyOn(service as any, 'flagRetainedIdentityMatch').mockResolvedValue(undefined);
      const result: any = await service.verifyForeignIdentity('user-1', dto);
      expect(result).toMatchObject({ verified: true, fallback_required: false });
    });

    it('falls back to a document upload when the registry name differs', async () => {
      const { service, saveCheck } = build({ providerOverrides: {
        findForeignRoute: jest.fn().mockReturnValue(route),
        lookupForeign: jest.fn().mockResolvedValue({ passed: true, first_name: 'Kofi', last_name: 'Mensah' }),
      } });
      const result: any = await service.verifyForeignIdentity('user-1', dto);
      expect(result).toMatchObject({ verified: false, fallback_required: true });
      expect(saveCheck).toHaveBeenCalledWith(expect.objectContaining({ status: 'inconclusive' }));
    });

    it('falls back to a document upload when the provider fails', async () => {
      const { service } = build({ providerOverrides: {
        findForeignRoute: jest.fn().mockReturnValue(route),
        lookupForeign: jest.fn().mockRejectedValue(new ServiceUnavailableException()),
      } });
      const result: any = await service.verifyForeignIdentity('user-1', dto);
      expect(result).toMatchObject({ verified: false, fallback_required: true });
    });
  });

  describe('document capture completion', () => {
    const record = (overrides: Record<string, unknown> = {}) => ({
      method: 'documentcapture',
      provider_state: 'complete',
      integrity_ok: true,
      integrity_notes: [],
      metadata: { domyheritage_session_id: 'session-ref-12345678' },
      firstName: 'Ada', lastName: 'Obi', documentNumber: 'P12345678',
      dateOfBirth: '01.08.1990', dateOfExpiry: '01.01.2999', status: 'successful',
      documentType: 'Passport', Country: 'NG', fullDocumentFrontImage: 'BASE64FRONT',
      match_level: 7,
      ...overrides,
    });
    const dto = { session_id: 'session-ref-12345678', document_type: DocumentTypeDto.international_passport } as any;

    it('sends a clean capture to administrator confirmation while auto-pass is off', async () => {
      const { service, provider, saveCheck } = build();
      provider.getIdentityRecord.mockResolvedValue(record());
      const result: any = await service.completeDocumentCapture('user-1', dto);
      expect(provider.getIdentityRecord).toHaveBeenCalledWith('session-ref-12345678');
      expect(result.next_step).toBe('admin_review');
      expect(saveCheck).toHaveBeenCalledWith(expect.objectContaining({
        type: 'document_analysis', status: 'inconclusive', providerReference: 'session-ref-12345678',
      }));
    });

    it('approves a clean capture when auto-pass is on and no selfie checks are required', async () => {
      const { service, provider, prisma } = build();
      provider.documentAutoPass.mockReturnValue(true);
      provider.getIdentityRecord.mockResolvedValue(record());
      const result: any = await service.completeDocumentCapture('user-1', dto);
      expect(result.next_step).toBe('none');
      expect(prisma.verificationDocument.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'approved' }) }));
    });

    it('never auto-approves when the provider integrity checks need review', async () => {
      const { service, provider, prisma, saveCheck } = build();
      provider.documentAutoPass.mockReturnValue(true);
      provider.getIdentityRecord.mockResolvedValue(record({ integrity_ok: false, integrity_notes: ['text on document: CANNOT_CONFIRM_ID_IS_AUTHENTIC'] }));
      const result: any = await service.completeDocumentCapture('user-1', dto);
      expect(result.next_step).toBe('admin_review');
      expect(prisma.verificationDocument.update).not.toHaveBeenCalled();
      expect(saveCheck).toHaveBeenCalledWith(expect.objectContaining({
        status: 'inconclusive',
        reviewReason: expect.stringContaining('integrity'),
        result: expect.objectContaining({ integrity_ok: false }),
      }));
    });

    it('fails an expired document', async () => {
      const { service, provider, saveCheck } = build();
      provider.getIdentityRecord.mockResolvedValue(record({ dateOfExpiry: '01.01.2001' }));
      await service.completeDocumentCapture('user-1', dto);
      expect(saveCheck).toHaveBeenCalledWith(expect.objectContaining({ status: 'failed', reviewReason: 'The document has expired' }));
    });

    it('sends a name mismatch to review', async () => {
      const { service, provider, saveCheck } = build();
      provider.documentAutoPass.mockReturnValue(true);
      provider.getIdentityRecord.mockResolvedValue(record({ firstName: 'Kofi', lastName: 'Mensah' }));
      const result: any = await service.completeDocumentCapture('user-1', dto);
      expect(result.next_step).toBe('admin_review');
      expect(saveCheck).toHaveBeenCalledWith(expect.objectContaining({ status: 'inconclusive' }));
    });

    it('now accepts a national ID capture instead of forcing an upload', async () => {
      const { service, provider } = build();
      provider.getIdentityRecord.mockResolvedValue(record());
      await service.completeDocumentCapture('user-1', { ...dto, document_type: DocumentTypeDto.national_id });
      expect(provider.getIdentityRecord).toHaveBeenCalled();
    });

    it('falls back to upload when no document image can be read', async () => {
      const { service, provider, prisma } = build();
      provider.getIdentityRecord.mockResolvedValue(record({ fullDocumentFrontImage: undefined }));
      const result: any = await service.completeDocumentCapture('user-1', dto);
      expect(result).toMatchObject({ verified: false, fallback_required: true, next_step: 'upload' });
      expect(prisma.verificationDocument.create).not.toHaveBeenCalled();
    });

    it('falls back to upload when the provider is unavailable', async () => {
      const { service, provider } = build();
      provider.getIdentityRecord.mockRejectedValue(new ServiceUnavailableException());
      const result: any = await service.completeDocumentCapture('user-1', dto);
      expect(result).toMatchObject({ fallback_required: true, next_step: 'upload' });
    });

    it('rejects a replayed session', async () => {
      const { service, provider } = build({ sessionOverrides: { status: 'completed' } });
      await expect(service.completeDocumentCapture('user-1', dto)).rejects.toBeInstanceOf(ConflictException);
      expect(provider.getIdentityRecord).not.toHaveBeenCalled();
    });

    it('rejects an expired session without reading the provider', async () => {
      const { service, provider, prisma } = build({ sessionOverrides: { expires_at: new Date(Date.now() - 1000) } });
      await expect(service.completeDocumentCapture('user-1', dto)).rejects.toBeInstanceOf(BadRequestException);
      expect(provider.getIdentityRecord).not.toHaveBeenCalled();
      expect(prisma.kycSdkSession.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: { status: 'expired' } }));
    });
  });

  describe('liveness session', () => {
    it('starts a provider session and stores it as a vove session', async () => {
      const { service, provider, prisma } = build({ providerOverrides: { livenessMode: jest.fn(() => 'sdk') } });
      jest.spyOn(service as any, 'findPendingPrimaryDocument').mockResolvedValue({ id: 'doc-1' });
      const result: any = await service.startLivenessSession('user-1');
      expect(provider.createLivenessSession).toHaveBeenCalled();
      expect(result).toMatchObject({ session_token: 'tok', sdk_session_id: 'live-ref', public_key: 'pub', environment: 'Sandbox' });
      expect(prisma.kycSdkSession.create).toHaveBeenCalledWith({ data: expect.objectContaining({ provider: 'vove', provider_session_id: 'live-ref' }) });
    });

    it('is refused when liveness is not enabled', async () => {
      const { service } = build();
      await expect(service.startLivenessSession('user-1')).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('AML screening', () => {
    it('refers the case to an administrator when AML is not enabled', async () => {
      const { service, provider, saveCheck } = build();
      const result: any = await service.screenAml('user-1');
      expect(result).toMatchObject({ passed: false, review_required: true });
      expect(provider.screenAml).not.toHaveBeenCalled();
      expect(saveCheck).toHaveBeenCalledWith(expect.objectContaining({ type: 'aml_screening', status: 'inconclusive' }));
    });

    it('records a pass on NO_MATCH', async () => {
      const { service, provider, saveCheck } = build({ providerOverrides: {
        isEnabled: jest.fn((f: string) => f === 'amlScreening'),
        screenAml: jest.fn().mockResolvedValue({ passed: true, status: 'clear', match_status: 'No Match', provider_reference: 'case-1' }),
      } });
      const result: any = await service.screenAml('user-1');
      expect(provider.screenAml).toHaveBeenCalledWith(expect.objectContaining({ name: 'Ada Obi', dateOfBirth: '1990-08-01' }));
      expect(result).toEqual({ message: 'AML screening passed', passed: true });
      expect(saveCheck).toHaveBeenCalledWith(expect.objectContaining({ status: 'passed', providerReference: 'case-1' }));
    });

    it('records a review and never returns evidence to the customer', async () => {
      const { service, saveCheck } = build({ providerOverrides: {
        isEnabled: jest.fn((f: string) => f === 'amlScreening'),
        screenAml: jest.fn().mockResolvedValue({ passed: false, status: 'review', match_status: 'Potential Match', evidence: { secret: 'hit' }, provider_reference: 'case-2' }),
      } });
      const result: any = await service.screenAml('user-1');
      expect(result).toEqual({ message: 'AML screening requires review', passed: false });
      expect(JSON.stringify(result)).not.toContain('hit');
      expect(saveCheck).toHaveBeenCalledWith(expect.objectContaining({ status: 'inconclusive' }));
    });
  });
});
