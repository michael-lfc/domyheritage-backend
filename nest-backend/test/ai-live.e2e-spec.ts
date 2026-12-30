import { ConfigService } from '@nestjs/config';

import { AiService } from '../src/ai/ai.service';
import { PropertyService } from '../src/property/property.service';

/**
 * LIVE check against the real Gemini (Vertex AI Express Mode) API.
 *
 * Skipped unless you opt in, because every run spends a little Gemini quota:
 *
 *   Git Bash:   RUN_LIVE_AI=true GOOGLE_AI_API_KEY=your-key npm run test:e2e -- ai-live
 *
 * Optional: GOOGLE_AI_MODEL, GOOGLE_AI_BASE_URL (same names as the app config).
 *
 * It proves what the mocked tests cannot: that your key and model accept
 * function calling, and that Gemini really decides to search for listing
 * questions but not for general ones. The database is faked, so no
 * database or user account is needed.
 *
 * Gemini's behaviour is not 100% deterministic. If one of these fails
 * rarely, run it again before treating it as a bug.
 */
const live =
  process.env.RUN_LIVE_AI === 'true' && !!process.env.GOOGLE_AI_API_KEY;
const suite = live ? describe : describe.skip;

suite('Gemini tool calling (live)', () => {
  jest.setTimeout(60000);

  let service: AiService;
  let fetchApprovedProperties: jest.Mock;

  beforeEach(() => {
    fetchApprovedProperties = jest.fn().mockResolvedValue({
      data: [
        {
          id: 'property-1',
          property_title: 'Lekki Family Home',
          property_type: 'apartment',
          property_category: 'rent',
          city: 'Lekki',
          state: 'Lagos',
          country: 'Nigeria',
          country_code: 'NG',
          price: '2500000',
          currency: 'NGN',
          bedrooms: 3,
          bathrooms: 2,
          availability_status: 'available',
        },
      ],
      meta: { total: 1, page: 1, limit: 5, total_pages: 1 },
    });

    const config = {
      get: (key: string) => {
        if (key === 'googleAi.apiKey') return process.env.GOOGLE_AI_API_KEY;
        if (key === 'googleAi.model') {
          return process.env.GOOGLE_AI_MODEL || 'gemini-2.5-flash';
        }
        if (key === 'googleAi.baseUrl') {
          return (
            process.env.GOOGLE_AI_BASE_URL ||
            'https://aiplatform.googleapis.com/v1'
          );
        }
        return undefined;
      },
    } as unknown as ConfigService;

    service = new AiService(config, {
      fetchApprovedProperties,
    } as unknown as PropertyService);
  });

  it('searches the database for a listing question and answers from the result', async () => {
    const answer = await service.assistant(
      'What apartments for rent are available in Lekki?',
    );

    expect(fetchApprovedProperties).toHaveBeenCalled();
    expect(answer.length).toBeGreaterThan(0);
    expect(answer).toMatch(/lekki/i);
  });

  it('answers a general question without searching the database', async () => {
    const answer = await service.assistant(
      'In two sentences, what is a mortgage?',
    );

    expect(fetchApprovedProperties).not.toHaveBeenCalled();
    expect(answer.length).toBeGreaterThan(0);
  });

  it('passes the country it was asked about instead of assuming Nigeria', async () => {
    await service.assistant('Show me flats for sale in Accra, Ghana.');

    expect(fetchApprovedProperties).toHaveBeenCalledWith(
      expect.objectContaining({ country_code: 'GH', worldwide: false }),
    );
  });
});