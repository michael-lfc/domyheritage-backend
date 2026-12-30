import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { VoveService } from './vove.service';

describe('VoveService', () => {
  const baseConfig: Record<string, unknown> = {
    VOVE_API_KEY: 'private-test-key',
    VOVE_PUBLIC_KEY: 'public-test-key',
    VOVE_ENV: 'sandbox',
    VOVE_DOCUMENT_CAPTURE_ENABLED: true,
    VOVE_LIVENESS_ENABLED: true,
    VOVE_LIVENESS_FLOW_ID: 'liveness-flow',
    VOVE_AML_SCREENING_ENABLED: true,
    VOVE_AML_FLOW_ID: 'aml-flow',
    VOVE_NIN_FLOW_ID: 'nin-flow',
    VOVE_BVN_FLOW_ID: 'bvn-flow',
    VOVE_KYC_FLOW_ID: 'kyc-flow',
    VOVE_MIN_FACE_MATCH_LEVEL: 5,
  };

  const build = (overrides: Record<string, unknown> = {}) => {
    const values = { ...baseConfig, ...overrides };
    const config = { get: jest.fn((key: string) => values[key]) };
    const service = new VoveService(config as unknown as ConfigService);
    jest.spyOn(service as any, 'delay').mockResolvedValue(undefined);
    return { service };
  };

  const registryUser = (check: Record<string, unknown>) => ({ refId: 'x', status: 'open', governmentRegistryChecks: [check] });
  const verifiedNin = {
    country: 'NG', registry: 'NIN', status: 'completed',
    data: { firstName: 'Ada', middleName: 'N', lastName: 'Obi' },
    result: { source: 'api', outcome: 'verified', verificationStatus: 'verified', verificationReason: 'registry_lookup_verified' },
  };

  afterEach(() => jest.restoreAllMocks());

  describe('HTTP', () => {
    it('uses the sandbox host with x-api-key authentication', async () => {
      const { service } = build();
      const post = jest.spyOn(axios, 'post').mockResolvedValue({ data: { success: true, token: 'tok' } } as any);
      await service.createDocumentCaptureSession('ref-1');
      expect(post).toHaveBeenCalledWith('https://api.voveid.net/v2/sessions', expect.any(Object), expect.objectContaining({
        headers: expect.objectContaining({ 'x-api-key': 'private-test-key' }),
      }));
    });

    it('uses the production host when VOVE_ENV is live', async () => {
      const { service } = build({ VOVE_ENV: 'live' });
      const post = jest.spyOn(axios, 'post').mockResolvedValue({ data: { success: true, token: 'tok' } } as any);
      await service.createDocumentCaptureSession('ref-1');
      expect(post.mock.calls[0][0]).toBe('https://api.voveid.com/v2/sessions');
      expect(service.isSandbox).toBe(false);
    });

    it('fails closed when the API key is missing', async () => {
      const { service } = build({ VOVE_API_KEY: undefined });
      await expect(service.createDocumentCaptureSession('ref-1')).rejects.toBeInstanceOf(ServiceUnavailableException);
    });
  });

  describe('feature flags', () => {
    it('never enables server-side face match or uploaded-image analysis', () => {
      const { service } = build();
      expect(service.isEnabled('faceMatch')).toBe(false);
      expect(service.isEnabled('documentAnalysis')).toBe(false);
    });

    it('requires the flow id for liveness and AML', () => {
      expect(build().service.isEnabled('liveness')).toBe(true);
      expect(build({ VOVE_LIVENESS_FLOW_ID: '' }).service.isEnabled('liveness')).toBe(false);
      expect(build({ VOVE_AML_FLOW_ID: '' }).service.isEnabled('amlScreening')).toBe(false);
    });

    it('requires the public key for document capture', () => {
      expect(build().service.documentCaptureEnabled()).toBe(true);
      expect(build({ VOVE_PUBLIC_KEY: '' }).service.documentCaptureEnabled()).toBe(false);
    });
  });

  describe('NIN / BVN lookup', () => {
    it('creates a registry session and reads the verdict from the user resource', async () => {
      const { service } = build();
      const post = jest.spyOn(service as any, 'post').mockResolvedValue({ success: true, token: 'tok' });
      const get = jest.spyOn(service as any, 'get').mockResolvedValue(registryUser(verifiedNin));

      await expect(service.lookup('nin', '12345678901')).resolves.toEqual({
        first_name: 'Ada', middle_name: 'N', last_name: 'Obi',
      });
      expect(post).toHaveBeenCalledWith('/v2/sessions', expect.objectContaining({
        flowId: 'nin-flow',
        forceCreation: true,
        governmentRegistryChecks: [{ country: 'NG', registry: 'NIN', identifier: '12345678901' }],
      }), 'NIN');
      const refId = (post.mock.calls[0][1] as any).refId as string;
      expect(refId).toMatch(/^reg-nin-/);
      expect(get).toHaveBeenCalledWith(`/v2/users/${refId}`, {}, 'NIN', true);
    });

    it('uses the BVN flow for BVN', async () => {
      const { service } = build();
      const post = jest.spyOn(service as any, 'post').mockResolvedValue({ success: true, token: 'tok' });
      jest.spyOn(service as any, 'get').mockResolvedValue(registryUser({ ...verifiedNin, registry: 'BVN' }));
      await service.lookup('bvn', '12345678901');
      expect(post).toHaveBeenCalledWith('/v2/sessions', expect.objectContaining({ flowId: 'bvn-flow' }), 'BVN');
    });

    it('waits while the check is still running, then returns the verdict', async () => {
      const { service } = build();
      jest.spyOn(service as any, 'post').mockResolvedValue({ success: true, token: 'tok' });
      const get = jest.spyOn(service as any, 'get')
        .mockResolvedValueOnce(registryUser({ country: 'NG', registry: 'NIN', status: 'in_progress', data: null }))
        .mockResolvedValueOnce(registryUser(verifiedNin));
      await expect(service.lookup('nin', '12345678901')).resolves.toMatchObject({ first_name: 'Ada' });
      expect(get).toHaveBeenCalledTimes(2);
    });

    it('reports a missing registry record as a bad request', async () => {
      const { service } = build();
      jest.spyOn(service as any, 'post').mockResolvedValue({ success: true, token: 'tok' });
      jest.spyOn(service as any, 'get').mockResolvedValue(registryUser({
        country: 'NG', registry: 'BVN', status: 'completed', data: null,
        result: { outcome: 'not_verified', verificationStatus: 'not_verified', verificationReason: 'registry_record_not_found' },
      }));
      await expect(service.lookup('bvn', '12345678901')).rejects.toBeInstanceOf(BadRequestException);
    });

    it('treats a provider error as unavailable, not as a failed identity', async () => {
      const { service } = build();
      jest.spyOn(service as any, 'post').mockResolvedValue({ success: true, token: 'tok' });
      jest.spyOn(service as any, 'get').mockResolvedValue(registryUser({
        country: 'NG', registry: 'NIN', status: 'pending', data: null,
        result: { outcome: 'provider_error', verificationStatus: 'not_verified', verificationReason: 'provider_unavailable' },
      }));
      await expect(service.lookup('nin', '12345678901')).rejects.toBeInstanceOf(ServiceUnavailableException);
    });

    it('treats a verified verdict without a name as an incomplete result', async () => {
      const { service } = build();
      jest.spyOn(service as any, 'post').mockResolvedValue({ success: true, token: 'tok' });
      jest.spyOn(service as any, 'get').mockResolvedValue(registryUser({ ...verifiedNin, data: { firstName: 'Ada' } }));
      await expect(service.lookup('nin', '12345678901')).rejects.toBeInstanceOf(ServiceUnavailableException);
    });

    it('fails closed when the check never reaches a verdict', async () => {
      const { service } = build({ VOVE_LOOKUP_TIMEOUT_MS: 1000 });
      jest.spyOn(service as any, 'post').mockResolvedValue({ success: true, token: 'tok' });
      jest.spyOn(service as any, 'get').mockResolvedValue(registryUser({ country: 'NG', registry: 'NIN', status: 'pending', data: null }));
      let clock = 0;
      jest.spyOn(Date, 'now').mockImplementation(() => (clock += 600));
      await expect(service.lookup('nin', '12345678901')).rejects.toBeInstanceOf(ServiceUnavailableException);
    });

    it('does not call the provider when the flow id is not configured', async () => {
      const { service } = build({ VOVE_NIN_FLOW_ID: '' });
      const post = jest.spyOn(service as any, 'post');
      await expect(service.lookup('nin', '12345678901')).rejects.toBeInstanceOf(ServiceUnavailableException);
      expect(post).not.toHaveBeenCalled();
    });
  });

  describe('foreign identity routes', () => {
    const routes = JSON.stringify([{ country_code: 'gh', identity_type: 'Ghana_Card', registry: 'card', flow_id: 'gh-flow' }]);

    it('resolves a configured Ghana route case-insensitively', () => {
      const { service } = build({ VOVE_FOREIGN_IDENTITY_ROUTES: routes });
      expect(service.findForeignRoute('GH', 'ghana_card')).toMatchObject({ country_code: 'GH', registry: 'CARD', flow_id: 'gh-flow' });
      expect(service.findForeignRoute('GB', 'passport')).toBeUndefined();
    });

    it('configures no route by default', () => {
      expect(build().service.findForeignRoute('GH', 'ghana_card')).toBeUndefined();
    });

    it('rejects a registry VOVE does not support for that country and configures nothing', () => {
      const bad = JSON.stringify([{ country_code: 'GB', identity_type: 'passport', registry: 'PASSPORT' }]);
      expect(build({ VOVE_FOREIGN_IDENTITY_ROUTES: bad }).service.findForeignRoute('GB', 'passport')).toBeUndefined();
    });

    it('passes only on an explicit verified verdict', async () => {
      const { service } = build({ VOVE_FOREIGN_IDENTITY_ROUTES: routes });
      const route = service.findForeignRoute('GH', 'ghana_card')!;
      jest.spyOn(service as any, 'post').mockResolvedValue({ success: true, token: 'tok' });
      jest.spyOn(service as any, 'get').mockResolvedValue(registryUser({
        country: 'GH', registry: 'CARD', status: 'completed',
        data: { firstName: 'Kofi', lastName: 'Mensah' },
        result: { outcome: 'verified', verificationStatus: 'verified' },
      }));
      await expect(service.lookupForeign(route, { identityNumber: 'GHA-000000000-0' })).resolves.toMatchObject({
        passed: true, first_name: 'Kofi', last_name: 'Mensah',
      });
    });

    it('returns a non-passing result (document fallback) when the record is not verified', async () => {
      const { service } = build({ VOVE_FOREIGN_IDENTITY_ROUTES: routes });
      const route = service.findForeignRoute('GH', 'ghana_card')!;
      jest.spyOn(service as any, 'post').mockResolvedValue({ success: true, token: 'tok' });
      jest.spyOn(service as any, 'get').mockResolvedValue(registryUser({
        country: 'GH', registry: 'CARD', status: 'completed', data: null,
        result: { outcome: 'not_verified', verificationStatus: 'not_verified', verificationReason: 'registry_record_not_found' },
      }));
      await expect(service.lookupForeign(route, { identityNumber: 'GHA-000000000-0' })).resolves.toMatchObject({
        passed: false, reason: 'registry_record_not_found',
      });
    });
  });

  describe('SDK sessions', () => {
    it('creates a document-capture session with the KYC flow and prefilled name', async () => {
      const { service } = build();
      const post = jest.spyOn(service as any, 'post').mockResolvedValue({ success: true, token: 'short-lived' });
      await expect(service.createDocumentCaptureSession('ref-1', { firstName: 'Ada', lastName: 'Obi' }))
        .resolves.toEqual({ sessionId: 'ref-1', sessionToken: 'short-lived' });
      expect(post).toHaveBeenCalledWith('/v2/sessions', {
        refId: 'ref-1', flowId: 'kyc-flow', forceCreation: true, user: { firstName: 'Ada', lastName: 'Obi' },
      }, 'document capture session');
    });

    it('fails closed when no token comes back', async () => {
      const { service } = build();
      jest.spyOn(service as any, 'post').mockResolvedValue({ success: true });
      await expect(service.createDocumentCaptureSession('ref-1')).rejects.toBeInstanceOf(ServiceUnavailableException);
    });

    it('creates a liveness session with the liveness flow', async () => {
      const { service } = build();
      const post = jest.spyOn(service as any, 'post').mockResolvedValue({ success: true, token: 'tok' });
      await service.createLivenessSession('live-ref');
      expect(post).toHaveBeenCalledWith('/v2/sessions', expect.objectContaining({ refId: 'live-ref', flowId: 'liveness-flow' }), 'liveness session');
    });

    it('reports liveness as pending until the session is successful', async () => {
      const { service } = build();
      jest.spyOn(service as any, 'get').mockResolvedValue({ status: 'in-progress' });
      await expect(service.getLivenessResult('live-ref')).resolves.toEqual({ state: 'pending' });
    });

    it('reports liveness as pending for an unknown reference', async () => {
      const { service } = build();
      jest.spyOn(service as any, 'get').mockResolvedValue(undefined);
      await expect(service.getLivenessResult('live-ref')).resolves.toEqual({ state: 'pending' });
    });

    it('reads the selfie when liveness succeeded', async () => {
      const { service } = build();
      jest.spyOn(service as any, 'get')
        .mockResolvedValueOnce({ _id: 'user-res-1', status: 'successful' })
        .mockResolvedValueOnce({ selfie: 'BASE64SELFIE', documents: [] });
      await expect(service.getLivenessResult('live-ref')).resolves.toEqual({
        state: 'passed', faceImage: 'BASE64SELFIE', provider_reference: 'user-res-1',
      });
    });
  });

  describe('document capture result', () => {
    const cleanDoc = {
      stepId: 'ID_DOCUMENT', type: 'Passport', firstName: 'AMINA', lastName: 'EXAMPLE', fullName: 'AMINA EXAMPLE',
      dateOfBirth: '01.02.1990', dateOfExpiration: '15.07.2030', issuingCountry: 'NG', idNumber: 'X00000000',
      matchLevel: 7, digitalIDSpoof: 'LIKELY_PHYSICAL_ID', faceOnDocumentSpoof: 'LIKELY_ORIGINAL_FACE',
      textOnDocumentSpoof: 'LIKELY_ORIGINAL_TEXT', mrzStatus: 'SUCCESS',
    };
    const media = { selfie: 'S', documents: [{ stepId: 'ID_DOCUMENT', front: 'FRONTBASE64' }] };

    const mockGet = (service: VoveService, user: unknown, mediaBody: unknown = media) =>
      jest.spyOn(service as any, 'get').mockImplementation(async (path: any) =>
        String(path).endsWith('/documents') ? mediaBody : user);

    it('returns a pending record until VOVE reports success', async () => {
      const { service } = build();
      mockGet(service, { status: 'in-progress' });
      await expect(service.getIdentityRecord('ref-1')).resolves.toMatchObject({
        method: 'documentcapture', provider_state: 'pending', metadata: { domyheritage_session_id: 'ref-1' },
      });
    });

    it('returns undefined for an unknown reference', async () => {
      const { service } = build();
      jest.spyOn(service as any, 'get').mockResolvedValue(undefined);
      await expect(service.getIdentityRecord('ref-1')).resolves.toBeUndefined();
    });

    it('maps a clean successful result into the record the verification service reads', async () => {
      const { service } = build();
      mockGet(service, { status: 'successful', documents: [cleanDoc] });
      await expect(service.getIdentityRecord('ref-1')).resolves.toMatchObject({
        provider_state: 'complete',
        integrity_ok: true,
        integrity_notes: [],
        firstName: 'AMINA',
        lastName: 'EXAMPLE',
        documentNumber: 'X00000000',
        dateOfBirth: '01.02.1990',
        dateOfExpiry: '15.07.2030',
        Country: 'NG',
        documentType: 'Passport',
        fullDocumentFrontImage: 'FRONTBASE64',
        match_level: 7,
      });
    });

    it('flags a document-authenticity signal for human review', async () => {
      const { service } = build();
      mockGet(service, { status: 'successful', documents: [{ ...cleanDoc, textOnDocumentSpoof: 'CANNOT_CONFIRM_ID_IS_AUTHENTIC' }] });
      const record = await service.getIdentityRecord('ref-1');
      expect(record?.integrity_ok).toBe(false);
      expect(record?.integrity_notes[0]).toContain('text on document');
    });

    it('flags a face match level below the configured floor', async () => {
      const { service } = build({ VOVE_MIN_FACE_MATCH_LEVEL: 5 });
      mockGet(service, { status: 'successful', documents: [{ ...cleanDoc, matchLevel: 3 }] });
      const record = await service.getIdentityRecord('ref-1');
      expect(record?.integrity_ok).toBe(false);
      expect(record?.integrity_notes[0]).toContain('face match level 3');
    });

    it('is not integrity-ok when success comes back with no document', async () => {
      const { service } = build();
      mockGet(service, { status: 'successful', documents: [] });
      expect((await service.getIdentityRecord('ref-1'))?.integrity_ok).toBe(false);
    });

    it('still returns the record when document media is unavailable', async () => {
      const { service } = build();
      jest.spyOn(service as any, 'get').mockImplementation(async (path: any) => {
        if (String(path).endsWith('/documents')) throw new ServiceUnavailableException();
        return { status: 'successful', documents: [cleanDoc] };
      });
      const record = await service.getIdentityRecord('ref-1');
      expect(record?.provider_state).toBe('complete');
      expect(record?.fullDocumentFrontImage).toBeUndefined();
    });
  });

  describe('images', () => {
    it('accepts base64 and data URIs', async () => {
      const { service } = build();
      const bytes = Buffer.from([0xff, 0xd8, 0xff]);
      await expect(service.fetchImageBuffer(bytes.toString('base64'))).resolves.toEqual(bytes);
      await expect(service.fetchImageBuffer(`data:image/jpeg;base64,${bytes.toString('base64')}`)).resolves.toEqual(bytes);
    });

    it('never fetches a URL outside VOVE ID', async () => {
      const { service } = build();
      const get = jest.spyOn(axios, 'get');
      await expect(service.fetchImageBuffer('https://evil.example.test/face.jpg')).resolves.toBeUndefined();
      expect(get).not.toHaveBeenCalled();
    });

    it('rejects text that is not base64', async () => {
      const { service } = build();
      await expect(service.fetchImageBuffer('not base64 !!!')).resolves.toBeUndefined();
    });
  });

  describe('AML screening', () => {
    it('does not run when AML is not enabled', async () => {
      const { service } = build({ VOVE_AML_SCREENING_ENABLED: false });
      await expect(service.screenAml({ name: 'Ada Obi' })).rejects.toBeInstanceOf(ServiceUnavailableException);
    });

    it('creates a case with the AML flow and a VOVE-formatted date of birth', async () => {
      const { service } = build();
      const post = jest.spyOn(service as any, 'post').mockResolvedValue({ id: 'case-1', status: 'NO_MATCH' });
      await service.screenAml({ name: 'Ada Obi', dateOfBirth: '1990-08-01' });
      expect(post).toHaveBeenCalledWith('/aml/case', {
        flowId: 'aml-flow',
        screeningData: { name: 'Ada Obi', dob: '01.08.1990' },
        refId: expect.stringMatching(/^aml-/),
      }, 'AML screening');
    });

    it('passes only on NO_MATCH', async () => {
      const { service } = build();
      jest.spyOn(service as any, 'post').mockResolvedValue({ id: 'case-1', status: 'NO_MATCH' });
      await expect(service.screenAml({ name: 'Ada Obi' })).resolves.toMatchObject({
        passed: true, status: 'clear', match_status: 'No Match', provider_reference: 'case-1',
      });
    });

    it('sends IN_REVIEW to an administrator', async () => {
      const { service } = build();
      jest.spyOn(service as any, 'post').mockResolvedValue({ id: 'case-2', status: 'IN_REVIEW' });
      await expect(service.screenAml({ name: 'Ada Obi' })).resolves.toMatchObject({
        passed: false, status: 'review', match_status: 'Potential Match',
      });
    });

    it.each(['REJECTED', 'CLEARED', 'SOMETHING_NEW'])('does not treat %s as clear', async (status) => {
      const { service } = build();
      jest.spyOn(service as any, 'post').mockResolvedValue({ id: 'case-3', status });
      await expect(service.screenAml({ name: 'Ada Obi' })).resolves.toMatchObject({ passed: false, status: 'review' });
    });

    it('treats a response without an id or status as incomplete', async () => {
      const { service } = build();
      jest.spyOn(service as any, 'post').mockResolvedValue({ success: true });
      await expect(service.screenAml({ name: 'Ada Obi' })).resolves.toMatchObject({ passed: false, status: 'incomplete' });
    });
  });

  describe('stand-alone operations that do not exist on VOVE ID', () => {
    it('refuses uploaded-image analysis and stand-alone liveness', async () => {
      const { service } = build();
      await expect(service.analyzeDocument({ image: Buffer.alloc(1) })).rejects.toBeInstanceOf(ServiceUnavailableException);
      await expect(service.checkLiveness(Buffer.alloc(1))).rejects.toBeInstanceOf(ServiceUnavailableException);
    });

    it('never passes a server-side face comparison', async () => {
      const { service } = build();
      await expect(service.compareFaceToDocument({ document: Buffer.alloc(1), selfie: Buffer.alloc(1) }))
        .resolves.toMatchObject({ passed: false, inconclusive: true });
    });
  });
});
