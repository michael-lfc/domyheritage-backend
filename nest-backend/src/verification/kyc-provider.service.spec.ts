import { KycProviderService } from './kyc-provider.service';

describe('KycProviderService – VOVE ID-only routing', () => {
  const build = (overrides: Record<string, unknown> = {}) => {
    const vove = {
      isEnabled: jest.fn((feature: string) => feature === 'liveness'),
      documentAutoPass: jest.fn(() => false),
      documentCaptureEnabled: jest.fn(() => true),
      publicKey: 'public-test-key',
      isSandbox: true,
      findForeignRoute: jest.fn(),
      lookup: jest.fn(),
      lookupForeign: jest.fn(),
      analyzeDocument: jest.fn(),
      checkLiveness: jest.fn(),
      compareFaceToDocument: jest.fn(),
      screenAml: jest.fn(),
      createLivenessSession: jest.fn(),
      createDocumentCaptureSession: jest.fn(),
      getLivenessResult: jest.fn(),
      getIdentityRecord: jest.fn(),
      fetchImageBuffer: jest.fn(),
      ...overrides,
    };
    const service = new KycProviderService({ get: jest.fn() } as any, vove as any);
    return { service, vove };
  };

  it('always identifies VOVE ID as the active provider', () => {
    const { service } = build();
    expect(service.providerName).toBe('vove');
    expect(service.documentProviderName).toBe('vove');
    expect(service.providerFor('government_lookup')).toBe('vove');
    expect(service.providerFor('liveness')).toBe('vove');
  });

  it('delegates verification operations to VOVE ID', async () => {
    const { service, vove } = build();
    await service.lookup('bvn', '12345678901');
    expect(vove.lookup).toHaveBeenCalledWith('bvn', '12345678901');
    await service.createDocumentCaptureSession('ref-1', { firstName: 'Ada' });
    expect(vove.createDocumentCaptureSession).toHaveBeenCalledWith('ref-1', { firstName: 'Ada' });
  });

  it('exposes only safe SDK configuration', () => {
    const { service } = build();
    expect(service.sdkConfig()).toEqual({
      provider: 'vove',
      liveness: 'sdk',
      document_capture: true,
      face_match: false,
      public_key: 'public-test-key',
      public_merchant_key: 'public-test-key',
      environment: 'Sandbox',
      sandbox: true,
    });
  });

  it('reports the Production environment when not in sandbox', () => {
    const { service } = build({ isSandbox: false });
    expect(service.sdkConfig().environment).toBe('Production');
  });

  it('delegates foreign route lookup to the provider', () => {
    const { service, vove } = build();
    vove.findForeignRoute.mockReturnValue(undefined);
    expect(service.findForeignRoute('GB', 'national_id')).toBeUndefined();
    expect(vove.findForeignRoute).toHaveBeenCalledWith('GB', 'national_id');
  });
});