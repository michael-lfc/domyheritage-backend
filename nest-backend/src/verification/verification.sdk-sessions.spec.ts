import { ConflictException, NotFoundException } from '@nestjs/common';
import { DocumentTypeDto } from './dto/upload-document.dto';
import { VerificationService } from './verification.service';

describe('VerificationService – VOVE ID SDK session ownership and lifecycle', () => {
  const future = new Date(Date.now() + 60_000);

  const build = (sessionOverrides: Record<string, unknown> = {}) => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({ first_name: 'Test', last_name: 'User' }),
      },
      kycSdkSession: {
        create: jest.fn().mockResolvedValue({ id: 'created-sdk-session' }),
        findUnique: jest.fn().mockResolvedValue({
          id: 'sdk-session-row',
          user_id: 'user-1',
          kind: 'liveness',
          provider: 'vove',
          session_reference: 'yv-session-12345678',
          provider_session_id: 'yv-provider-session-12345678',
          status: 'issued',
          expires_at: future,
          ...sessionOverrides,
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const provider = {
      providerName: 'vove',
      providerFor: () => 'vove',
      isEnabled: jest.fn(() => true),
      livenessMode: () => 'sdk',
      documentCaptureEnabled: () => true,
      sdkConfig: () => ({
        provider: 'vove' as const,
        liveness: 'sdk',
        document_capture: true,
        face_match: false,
        public_key: 'public-test-key',
        public_merchant_key: 'public-test-key',
        environment: 'Sandbox' as const,
        sandbox: true,
      }),
      createDocumentCaptureSession: jest.fn().mockResolvedValue({ sessionId: 'provider-ref', sessionToken: 'short-lived-token' }),
      getLivenessResult: jest.fn().mockResolvedValue({ state: 'failed', provider_reference: 'yv-check-1' }),
      getIdentityRecord: jest.fn(),
    };
    const service = new VerificationService(
      prisma as any,
      { get: jest.fn() } as any,
      provider as any,
      {} as any,
      {} as any,
    );
    jest.spyOn(service as any, 'findPendingPrimaryDocument').mockResolvedValue({ id: 'document-1' });
    jest.spyOn(service as any, 'saveCheck').mockResolvedValue(undefined);
    jest.spyOn(service as any, 'ensureMethod').mockResolvedValue(undefined);
    return { service, prisma, provider };
  };

  it('marks a failed liveness session as terminal so it cannot be replayed', async () => {
    const { service, prisma } = build();
    const result = await service.completeLiveness('user-1', 'yv-session-12345678');
    expect(result.status).toBe('failed');
    expect(prisma.kycSdkSession.updateMany).toHaveBeenCalledWith({
      where: { id: 'sdk-session-row', status: 'issued' },
      data: { status: 'failed', completed_at: expect.any(Date) },
    });
    expect(prisma.kycSdkSession.findUnique).toHaveBeenCalledWith({
      where: { session_reference: 'yv-session-12345678' },
    });
    expect((service as any).kycProvider.getLivenessResult).toHaveBeenCalledWith('yv-provider-session-12345678');
  });

  it('creates a provider session bound to the user and returns the token with the public key', async () => {
    const { service, prisma, provider } = build();
    const result = await service.startDocumentCaptureSession('user-1');

    expect(result.session_id).toEqual(expect.any(String));
    expect(result.session_token).toBe('short-lived-token');
    expect(result.metadata).toEqual({ domyheritage_session_id: result.session_id });
    expect(result.public_key).toBe('public-test-key');
    expect(result.environment).toBe('Sandbox');
    // The provider refId is the server-generated reference, never a browser value.
    expect(provider.createDocumentCaptureSession).toHaveBeenCalledWith(result.session_id, { firstName: 'Test', lastName: 'User' });
    expect(prisma.kycSdkSession.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        user_id: 'user-1',
        kind: 'document_capture',
        provider: 'vove',
        session_reference: result.session_id,
        provider_session_id: 'provider-ref',
        expires_at: expect.any(Date),
      }),
    });
    expect(provider.getLivenessResult).not.toHaveBeenCalled();
  });

  it('does not allow a different user to complete a liveness session', async () => {
    const { service, provider } = build({ user_id: 'another-user' });
    await expect(service.completeLiveness('user-1', 'yv-session-12345678')).rejects.toBeInstanceOf(NotFoundException);
    expect(provider.getLivenessResult).not.toHaveBeenCalled();
  });

  it('does not allow a different user to claim a document capture result', async () => {
    const { service, provider, prisma } = build({ user_id: 'another-user', kind: 'document_capture' });
    await expect(service.completeDocumentCapture('user-1', {
      session_id: 'yv-session-12345678',
      document_type: DocumentTypeDto.national_id,
    })).rejects.toBeInstanceOf(NotFoundException);
    expect(provider.getIdentityRecord).not.toHaveBeenCalled();
    expect(prisma.kycSdkSession.updateMany).not.toHaveBeenCalled();
  });

  it('does not accept a document capture whose provider metadata has another session reference', async () => {
    const { service, provider, prisma } = build({ kind: 'document_capture' });
    provider.getIdentityRecord.mockResolvedValue({
      method: 'documentcapture',
      provider_state: 'complete',
      metadata: { domyheritage_session_id: 'some-other-session' },
    });

    const result = await service.completeDocumentCapture('user-1', {
      session_id: 'yv-session-12345678',
      document_type: DocumentTypeDto.international_passport,
    });

    expect(result).toMatchObject({ verified: false, fallback_required: true, next_step: 'upload' });
    // Read with the refId stored server-side for this session, not anything the browser sent.
    expect(provider.getIdentityRecord).toHaveBeenCalledWith('yv-provider-session-12345678');
    expect(prisma.kycSdkSession.updateMany).toHaveBeenCalledWith({
      where: { id: 'sdk-session-row', status: 'issued' },
      data: { status: 'failed', completed_at: expect.any(Date) },
    });
  });

  it('keeps the capture session open while the provider result is still pending', async () => {
    const { service, provider, prisma } = build({ kind: 'document_capture' });
    provider.getIdentityRecord.mockResolvedValue({
      method: 'documentcapture',
      provider_state: 'pending',
      metadata: { domyheritage_session_id: 'yv-session-12345678' },
    });

    const result = await service.completeDocumentCapture('user-1', {
      session_id: 'yv-session-12345678',
      document_type: DocumentTypeDto.international_passport,
    });

    expect(result).toMatchObject({ status: 'pending', verified: false, retry_after_seconds: 3 });
    // Not claimed or failed: the client may ask again.
    expect(prisma.kycSdkSession.updateMany).not.toHaveBeenCalled();
  });

  it('rejects a previously completed liveness session', async () => {
    const { service, provider } = build({ status: 'completed' });
    await expect(service.completeLiveness('user-1', 'yv-session-12345678')).rejects.toBeInstanceOf(ConflictException);
    expect(provider.getLivenessResult).not.toHaveBeenCalled();
  });
});