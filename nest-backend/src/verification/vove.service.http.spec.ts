import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosError } from 'axios';
import { VoveService } from './vove.service';

// These tests exercise the real HTTP helpers (only axios is mocked): URLs, headers, and error mapping.
describe('VoveService – HTTP behaviour', () => {
  const values: Record<string, unknown> = {
    VOVE_API_KEY: 'private-test-key', VOVE_PUBLIC_KEY: 'pub', VOVE_ENV: 'sandbox',
    VOVE_NIN_FLOW_ID: 'nin-flow', VOVE_AML_FLOW_ID: 'aml-flow', VOVE_AML_SCREENING_ENABLED: true,
  };
  const build = (overrides: Record<string, unknown> = {}) => {
    const merged = { ...values, ...overrides };
    const service = new VoveService({ get: (k: string) => merged[k] } as unknown as ConfigService);
    jest.spyOn(service as any, 'delay').mockResolvedValue(undefined);
    return service;
  };
  const axiosError = (status: number, data: unknown = {}) =>
    new AxiosError('failed', 'ERR', undefined, undefined, { status, data } as any);

  afterEach(() => jest.restoreAllMocks());

  it('honours a base URL override and strips the trailing slash', async () => {
    const post = jest.spyOn(axios, 'post').mockResolvedValue({ data: { success: true, token: 't' } } as any);
    await build({ VOVE_API_BASE_URL: 'https://proxy.example.test/' }).createDocumentCaptureSession('r');
    expect(post.mock.calls[0][0]).toBe('https://proxy.example.test/v2/sessions');
  });

  it('reads results with GET and URL-encodes the refId', async () => {
    const get = jest.spyOn(axios, 'get').mockResolvedValue({ data: { status: 'in-progress' } } as any);
    await build().getLivenessResult('a/b c');
    expect(get.mock.calls[0][0]).toBe('https://api.voveid.net/v2/users/a%2Fb%20c');
    expect((get.mock.calls[0][1] as any).headers['x-api-key']).toBe('private-test-key');
  });

  it('calls the unversioned AML endpoint', async () => {
    const post = jest.spyOn(axios, 'post').mockResolvedValue({ data: { id: 'c1', status: 'NO_MATCH' } } as any);
    await build().screenAml({ name: 'Ada Obi' });
    expect(post.mock.calls[0][0]).toBe('https://api.voveid.net/aml/case');
  });

  it.each([400, 404, 422])('maps HTTP %s on a write to a bad request', async (status) => {
    jest.spyOn(axios, 'post').mockRejectedValue(axiosError(status, { message: 'Date of birth must be in DD.MM.YYYY format' }));
    await expect(build().screenAml({ name: 'Ada Obi' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it.each([401, 403, 429, 500, 502])('maps HTTP %s to service unavailable', async (status) => {
    jest.spyOn(axios, 'post').mockRejectedValue(axiosError(status));
    await expect(build().screenAml({ name: 'Ada Obi' })).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('maps a network failure to service unavailable', async () => {
    jest.spyOn(axios, 'post').mockRejectedValue(new Error('socket hang up'));
    await expect(build().screenAml({ name: 'Ada Obi' })).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('treats a 404 on a result read as "not found yet", not an error', async () => {
    jest.spyOn(axios, 'get').mockRejectedValue(axiosError(404));
    await expect(build().getIdentityRecord('ref')).resolves.toBeUndefined();
  });

  it('does not treat a 500 on a result read as a pending result', async () => {
    jest.spyOn(axios, 'get').mockRejectedValue(axiosError(500));
    await expect(build().getIdentityRecord('ref')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('never leaks the API key into error messages', async () => {
    jest.spyOn(axios, 'post').mockRejectedValue(axiosError(401, { message: 'bad key' }));
    const error: any = await build().screenAml({ name: 'Ada Obi' }).catch((e) => e);
    expect(JSON.stringify(error.getResponse())).not.toContain('private-test-key');
  });

  it('polls a real registry flow end to end over HTTP', async () => {
    jest.spyOn(axios, 'post').mockResolvedValue({ data: { success: true, token: 't' } } as any);
    jest.spyOn(axios, 'get')
      .mockResolvedValueOnce({ data: { governmentRegistryChecks: [{ country: 'NG', registry: 'NIN', status: 'in_progress', data: null }] } } as any)
      .mockResolvedValueOnce({ data: { governmentRegistryChecks: [{
        country: 'NG', registry: 'NIN', status: 'completed', data: { firstName: 'Ada', lastName: 'Obi' },
        result: { outcome: 'verified', verificationStatus: 'verified' },
      }] } } as any);
    await expect(build().lookup('nin', '12345678901')).resolves.toMatchObject({ first_name: 'Ada', last_name: 'Obi' });
  });
});
