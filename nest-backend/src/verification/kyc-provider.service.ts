import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { VoveService } from './vove.service';
import type { DocumentCaptureSession, LivenessSession, SdkLivenessResult, VoveForeignRoute } from './vove.service';

type Feature = 'documentAnalysis' | 'liveness' | 'faceMatch' | 'amlScreening';

/**
 * Active KYC provider adapter.
 * VOVE ID is the only provider registered in this application. The legacy DojahService source
 * file is intentionally retained but is not injected here or registered by VerificationModule,
 * so a Dojah adapter can be added next to VoveService once that account is activated.
 */
@Injectable()
export class KycProviderService {
  constructor(private readonly config: ConfigService, private readonly vove: VoveService) {}

  get providerName(): 'vove' { return 'vove'; }
  get documentProviderName(): 'vove' { return 'vove'; }

  providerFor(_checkType: string): 'vove' { return 'vove'; }

  isEnabled(name: Feature): boolean { return this.vove.isEnabled(name); }

  livenessMode(): 'sdk' | 'off' { return this.isEnabled('liveness') ? 'sdk' : 'off'; }

  documentAutoPass(): boolean { return this.vove.documentAutoPass(); }
  documentCaptureEnabled(): boolean { return this.vove.documentCaptureEnabled(); }

  // Only public values: the public SDK key is safe to expose, the private API key never is.
  // `public_merchant_key` is kept as an alias of `public_key` so existing clients keep working.
  sdkConfig() {
    return {
      provider: 'vove' as const,
      liveness: this.livenessMode(),
      document_capture: this.documentCaptureEnabled(),
      face_match: this.isEnabled('faceMatch'),
      public_key: this.vove.publicKey ?? null,
      public_merchant_key: this.vove.publicKey ?? null,
      environment: this.vove.isSandbox ? ('Sandbox' as const) : ('Production' as const),
      sandbox: this.vove.isSandbox,
    };
  }

  findForeignRoute(countryCode: string, identityType: string): VoveForeignRoute | undefined {
    return this.vove.findForeignRoute(countryCode, identityType);
  }

  lookup(kind: 'bvn' | 'nin', number: string) { return this.vove.lookup(kind, number); }
  lookupForeign(route: VoveForeignRoute, input: { identityNumber: string; dateOfBirth?: string; firstName?: string; lastName?: string }) {
    return this.vove.lookupForeign(route, input);
  }
  analyzeDocument(input: { image: Buffer; backImage?: Buffer; documentType?: string }) { return this.vove.analyzeDocument(input); }
  checkLiveness(image: Buffer) { return this.vove.checkLiveness(image); }
  compareFaceToDocument(input: { document: Buffer; selfie: Buffer; firstName?: string; lastName?: string }) {
    return this.vove.compareFaceToDocument(input);
  }
  screenAml(input: { name: string; dateOfBirth?: string; nationality?: string; idNumber?: string }) {
    return this.vove.screenAml(input);
  }
  createLivenessSession(userReference?: string): Promise<LivenessSession> { return this.vove.createLivenessSession(userReference); }
  createDocumentCaptureSession(refId: string, user?: { firstName?: string; lastName?: string }): Promise<DocumentCaptureSession> {
    return this.vove.createDocumentCaptureSession(refId, user);
  }
  getLivenessResult(sessionId: string): Promise<SdkLivenessResult> { return this.vove.getLivenessResult(sessionId); }
  getIdentityRecord(id: string) { return this.vove.getIdentityRecord(id); }
  fetchProviderImage(reference: string) { return this.vove.fetchImageBuffer(reference); }
}
