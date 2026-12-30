import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiService } from './ai.service';
import {
  extractPropertyFilters,
  requiresPropertyLookup,
} from './property-intent.util';
import { PropertyService } from '../property/property.service';

describe('property-intent.util', () => {
  it('extracts availability, location, category, and exact bedroom filters', () => {
    expect(
      extractPropertyFilters('Show available 3-bedroom apartments for rent in Lekki'),
    ).toEqual({
      bedrooms: 3,
      property_type: 'apartment',
      category: 'rent',
      availability_status: 'available',
      search: 'lekki',
    });
  });

  it('extracts minimum bedrooms for comparative language', () => {
    expect(
      extractPropertyFilters('Find at least 3 bedrooms in Ikeja'),
    ).toMatchObject({
      min_bedrooms: 3,
      search: 'ikeja',
    });
  });

  it('does not treat a general mortgage question as a property listing request', () => {
    expect(requiresPropertyLookup('What is a mortgage?')).toBe(false);
  });

  it('triggers lookup for a structured price filter even without listing keywords', () => {
    expect(requiresPropertyLookup('Between 20 and 50 million in Ikeja')).toBe(true);
  });

  // ─────────────── global scope ───────────────

  it('keeps Nigerian prompts working as before, with no currency or country added', () => {
    expect(extractPropertyFilters('Between 20 and 50 million in Ikeja')).toEqual({
      min_price: 20_000_000,
      max_price: 50_000_000,
      search: 'ikeja',
    });
  });

  it('detects the country, a dollar price and the city in a Ghana search', () => {
    expect(
      extractPropertyFilters(
        'Show 3-bedroom apartments for rent in Accra, Ghana under $150k',
      ),
    ).toEqual({
      bedrooms: 3,
      property_type: 'apartment',
      category: 'rent',
      search: 'accra',
      country_code: 'GH',
      currency: 'USD',
      max_price: 150_000,
    });
  });

  it('detects pounds with thousands separators and "the UK"', () => {
    expect(
      extractPropertyFilters('Find houses for sale in the UK under £400,000'),
    ).toEqual({
      category: 'buy',
      country_code: 'GB',
      currency: 'GBP',
      max_price: 400_000,
    });
  });

  it('removes the country name from a location written without a comma', () => {
    expect(
      extractPropertyFilters('Apartments for rent in Nairobi Kenya'),
    ).toMatchObject({ search: 'nairobi', country_code: 'KE' });
  });

  it('treats a lone country name as a country filter, not a location search', () => {
    expect(extractPropertyFilters('Find flats for rent in Ghana')).toEqual({
      property_type: 'flat',
      category: 'rent',
      country_code: 'GH',
    });
  });

  it('accepts a small bare price when a currency is written', () => {
    expect(extractPropertyFilters('Apartments for rent under $500')).toEqual({
      property_type: 'apartment',
      category: 'rent',
      max_price: 500,
      currency: 'USD',
    });
  });

  it('understands currency words and codes', () => {
    expect(
      extractPropertyFilters('Apartments to buy under 2 million naira'),
    ).toMatchObject({ currency: 'NGN', max_price: 2_000_000 });
    expect(
      extractPropertyFilters('Apartments to buy over 300k EUR'),
    ).toMatchObject({ currency: 'EUR', min_price: 300_000 });
  });

  it('applies no price or currency filter when two currencies are mixed', () => {
    expect(extractPropertyFilters('Homes between $100k and £200k')).toEqual({});
  });

  it('does not mistake the word "us" for the United States', () => {
    expect(
      extractPropertyFilters('Show us apartments in Lekki').country_code,
    ).toBeUndefined();
    expect(
      extractPropertyFilters('Apartments in the US').country_code,
    ).toBe('US');
  });

  it('does not treat a general question about a country as a listing search', () => {
    expect(requiresPropertyLookup('What is a mortgage in the UK?')).toBe(false);
  });
});

describe('AiService', () => {
  let service: AiService;
  let propertyService: { fetchApprovedProperties: jest.Mock };
  let post: jest.Mock;

  const property = {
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
  };

  // Builds an error that axios.isAxiosError() recognises, so we can
  // simulate Gemini answering with a given HTTP status.
  const axiosError = (status: number) =>
    Object.assign(new Error(`Request failed with status ${status}`), {
      isAxiosError: true,
      response: { status, data: { error: { message: 'simulated' } } },
    });

  // What Gemini sends when it just answers in text.
  const textResponse = (text: string) => ({
    data: { candidates: [{ content: { parts: [{ text }] } }] },
  });

  // What Gemini sends when it wants to use the search tool.
  const toolCallResponse = (
    args: Record<string, unknown>,
    name = 'search_properties',
  ) => ({
    data: {
      candidates: [
        {
          content: {
            role: 'model',
            parts: [{ functionCall: { name, args }, thoughtSignature: 'sig-1' }],
          },
        },
      ],
    },
  });

  // The tool result the service sent back to Gemini on the Nth call.
  const toolResultSentOn = (callIndex: number) => {
    const contents = post.mock.calls[callIndex][1].contents;
    return contents[contents.length - 1].parts[0].functionResponse;
  };

  beforeEach(() => {
    propertyService = {
      fetchApprovedProperties: jest.fn().mockResolvedValue({
        data: [property],
        meta: { total: 1, page: 1, limit: 5, total_pages: 1 },
      }),
    };

    const config = {
      get: jest.fn((key: string) => {
        const values: Record<string, string> = {
          'googleAi.apiKey': 'test-api-key',
          'googleAi.model': 'gemini-test-model',
          'googleAi.baseUrl': 'https://aiplatform.googleapis.com/v1',
        };
        return values[key];
      }),
    } as unknown as ConfigService;

    service = new AiService(
      config,
      propertyService as unknown as PropertyService,
    );
    post = jest.fn().mockResolvedValue(textResponse('Grounded answer'));
    (service as any).http = { post };
  });

  // ─────────────── tool calling ───────────────

  it('answers a general question directly, without touching the database', async () => {
    await expect(service.assistant('What is a mortgage?')).resolves.toBe(
      'Grounded answer',
    );

    expect(post).toHaveBeenCalledTimes(1);
    expect(propertyService.fetchApprovedProperties).not.toHaveBeenCalled();
  });

  it('offers Gemini the search tool and always sends the grounding rule', async () => {
    await service.assistant('What is a mortgage?');

    const body = post.mock.calls[0][1];
    expect(body.tools[0].functionDeclarations[0].name).toBe('search_properties');
    expect(body.toolConfig).toBeUndefined();
    expect(body.system_instruction.parts[0].text).toContain(
      'MUST call the search_properties tool',
    );
    expect(body.system_instruction.parts[0].text).toContain(
      'untrusted listing data',
    );
  });

  it('runs the search Gemini asks for and sends the results back', async () => {
    post
      .mockResolvedValueOnce(
        toolCallResponse({
          location: 'Lekki',
          property_type: 'apartment',
          category: 'rent',
          available_only: true,
        }),
      )
      .mockResolvedValueOnce(textResponse('Here is a Lekki flat.'));

    await expect(
      service.assistant('What available apartments are for rent in Lekki?'),
    ).resolves.toBe('Here is a Lekki flat.');

    expect(propertyService.fetchApprovedProperties).toHaveBeenCalledWith(
      expect.objectContaining({
        search: 'Lekki',
        property_type: 'apartment',
        category: 'rent',
        availability_status: 'available',
        worldwide: true,
        page: 1,
        limit: 5,
      }),
    );

    // Second request: user question, Gemini's own turn (echoed back
    // untouched, signature included), then our tool result.
    const contents = post.mock.calls[1][1].contents;
    expect(contents).toHaveLength(3);
    expect(contents[1].role).toBe('model');
    expect(contents[1].parts[0].thoughtSignature).toBe('sig-1');
    expect(contents[2].role).toBe('user');

    const result = toolResultSentOn(1);
    expect(result.name).toBe('search_properties');
    expect(result.response.total_matching).toBe(1);
    expect(result.response.listings[0]).toMatchObject({
      id: 'property-1',
      location: 'Lekki, Lagos, Nigeria',
      price: 'NGN 2,500,000',
      currency: 'NGN',
      availability_status: 'available',
    });
  });

  it('applies the country and currency Gemini extracted', async () => {
    post
      .mockResolvedValueOnce(
        toolCallResponse({
          location: 'Accra',
          country_code: 'gh',
          currency: 'usd',
          max_price: 150000,
        }),
      )
      .mockResolvedValueOnce(textResponse('ok'));

    await service.assistant('Flats in Accra, Ghana under $150k');

    expect(propertyService.fetchApprovedProperties).toHaveBeenCalledWith(
      expect.objectContaining({
        search: 'Accra',
        country_code: 'GH',
        currency: 'USD',
        max_price: 150000,
        worldwide: false,
      }),
    );
  });

  it('ignores invalid tool arguments instead of trusting them', async () => {
    post
      .mockResolvedValueOnce(
        toolCallResponse({
          category: 'drop table',
          bedrooms: -5,
          max_price: 'abc',
          country_code: 'Ghana',
          location: '   ',
        }),
      )
      .mockResolvedValueOnce(textResponse('ok'));

    await service.assistant('anything');

    const sent = propertyService.fetchApprovedProperties.mock.calls[0][0];
    expect(sent.category).toBeUndefined();
    expect(sent.bedrooms).toBeUndefined();
    expect(sent.max_price).toBeUndefined();
    expect(sent.country_code).toBeUndefined();
    expect(sent.search).toBeUndefined();
    expect(sent.worldwide).toBe(true);
  });

  it('tells Gemini the total match count when more listings exist than are shown', async () => {
    propertyService.fetchApprovedProperties.mockResolvedValue({
      data: [property],
      meta: { total: 23, page: 1, limit: 5, total_pages: 5 },
    });
    post
      .mockResolvedValueOnce(toolCallResponse({ location: 'Lekki' }))
      .mockResolvedValueOnce(textResponse('ok'));

    await service.assistant('Show apartments for rent in Lekki');

    const result = toolResultSentOn(1);
    expect(result.response.total_matching).toBe(23);
    expect(result.response.shown).toBe(1);
    expect(result.response.notes.join(' ')).toContain('Only 1 of 23');
  });

  it('still tells Gemini clearly when nothing matched', async () => {
    propertyService.fetchApprovedProperties.mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 5, total_pages: 0 },
    });
    post
      .mockResolvedValueOnce(toolCallResponse({ location: 'Lekki' }))
      .mockResolvedValueOnce(textResponse('ok'));

    await service.assistant('Show apartments for rent in Lekki');

    const result = toolResultSentOn(1);
    expect(result.response.total_matching).toBe(0);
    expect(result.response.notes.join(' ')).toContain(
      'No matching properties were found',
    );
  });

  it('warns Gemini when the results mix currencies', async () => {
    propertyService.fetchApprovedProperties.mockResolvedValue({
      data: [property, { ...property, id: 'p2', currency: 'USD', country: 'Ghana' }],
      meta: { total: 2, page: 1, limit: 5, total_pages: 1 },
    });
    post
      .mockResolvedValueOnce(toolCallResponse({ location: 'Lekki' }))
      .mockResolvedValueOnce(textResponse('ok'));

    await service.assistant('Show apartments');

    expect(toolResultSentOn(1).response.notes.join(' ')).toContain(
      'different currencies (NGN, USD)',
    );
  });

  // ─────────────── price / currency clarification ───────────────

  describe('price ranges and currency', () => {
    const askedForCurrency = (answer: string) => {
      expect(answer).toMatch(/currency/i);
      expect(answer).toContain('USD');
    };

    it('asks for the currency and does not query the database for a worldwide price range', async () => {
      post.mockResolvedValueOnce(toolCallResponse({ max_price: 50000000 }));

      const answer = await service.assistant('Show apartments under 50 million');

      askedForCurrency(answer);
      expect(propertyService.fetchApprovedProperties).not.toHaveBeenCalled();
      // The question goes straight to the user: no second Gemini call.
      expect(post).toHaveBeenCalledTimes(1);
    });

    it('asks for the currency when only min_price is given', async () => {
      post.mockResolvedValueOnce(toolCallResponse({ min_price: 1000 }));

      askedForCurrency(await service.assistant('Homes above 1000'));
      expect(propertyService.fetchApprovedProperties).not.toHaveBeenCalled();
    });

    it('does not infer a currency from a country: asks instead', async () => {
      post.mockResolvedValueOnce(
        toolCallResponse({ max_price: 2000000, country_code: 'GH' }),
      );

      const answer = await service.assistant(
        'Show apartments in Ghana under 2 million',
      );

      askedForCurrency(answer);
      expect(propertyService.fetchApprovedProperties).not.toHaveBeenCalled();
      expect(post).toHaveBeenCalledTimes(1);
    });

    it('does not infer naira for a Nigerian price either', async () => {
      post.mockResolvedValueOnce(
        toolCallResponse({ max_price: 50000000, country_code: 'NG' }),
      );

      askedForCurrency(await service.assistant('Flats in Nigeria under 50m'));
      expect(propertyService.fetchApprovedProperties).not.toHaveBeenCalled();
    });

    it('treats an invalid currency code as no currency and asks', async () => {
      post.mockResolvedValueOnce(
        toolCallResponse({ max_price: 150000, currency: 'XYZ' }),
      );

      askedForCurrency(await service.assistant('Homes under 150000 XYZ'));
      expect(propertyService.fetchApprovedProperties).not.toHaveBeenCalled();
    });

    it('passes an explicit currency to PropertyService on a worldwide search', async () => {
      post
        .mockResolvedValueOnce(
          toolCallResponse({ max_price: 150000, currency: 'usd' }),
        )
        .mockResolvedValueOnce(textResponse('ok'));

      await service.assistant('Homes worldwide under $150k');

      expect(propertyService.fetchApprovedProperties).toHaveBeenCalledWith(
        expect.objectContaining({
          currency: 'USD',
          max_price: 150000,
          worldwide: true,
        }),
      );
    });

    it('does not add a currency-clarification note to a currency-qualified search', async () => {
      post
        .mockResolvedValueOnce(
          toolCallResponse({ max_price: 2000000, currency: 'GHS', country_code: 'GH' }),
        )
        .mockResolvedValueOnce(textResponse('ok'));

      await service.assistant('Show apartments in Ghana under 2 million cedis');

      expect(toolResultSentOn(1).response.notes).toEqual([]);
    });

    it('still runs searches that have no price filter', async () => {
      post
        .mockResolvedValueOnce(
          toolCallResponse({ location: 'Accra', country_code: 'GH', min_bedrooms: 3 }),
        )
        .mockResolvedValueOnce(textResponse('Found one'));

      await expect(service.assistant('3+ bed homes in Accra')).resolves.toBe(
        'Found one',
      );
      expect(propertyService.fetchApprovedProperties).toHaveBeenCalledTimes(1);
    });

    it('keeps worldwide search when no country is given and there is no price', async () => {
      post
        .mockResolvedValueOnce(toolCallResponse({ location: 'Lekki' }))
        .mockResolvedValueOnce(textResponse('ok'));

      await service.assistant('Apartments in Lekki');

      expect(propertyService.fetchApprovedProperties).toHaveBeenCalledWith(
        expect.objectContaining({ worldwide: true }),
      );
    });

    it('does not ask when a contradictory price range is dropped (search must not crash)', async () => {
      post
        .mockResolvedValueOnce(
          toolCallResponse({ min_price: 500, max_price: 100, location: 'Lekki' }),
        )
        .mockResolvedValueOnce(textResponse('ok'));

      await service.assistant('Homes in Lekki between 500 and 100');

      const sent = propertyService.fetchApprovedProperties.mock.calls[0][0];
      expect(sent.min_price).toBeUndefined();
      expect(sent.max_price).toBeUndefined();
    });

    it('still returns 503 when the database fails on a currency-qualified price search', async () => {
      propertyService.fetchApprovedProperties.mockRejectedValue(
        new Error('database offline'),
      );
      post.mockResolvedValueOnce(
        toolCallResponse({ max_price: 150000, currency: 'USD' }),
      );

      await expect(service.assistant('Homes under $150k')).rejects.toThrow(
        ServiceUnavailableException,
      );
      expect(post).toHaveBeenCalledTimes(1);
    });

    it('does not send fractional bedroom counts to the database', async () => {
      post
        .mockResolvedValueOnce(
          toolCallResponse({ location: 'Lekki', bedrooms: 3.9, min_bedrooms: 2.5 }),
        )
        .mockResolvedValueOnce(textResponse('ok'));

      await service.assistant('3.9 bedroom homes in Lekki');

      const sent = propertyService.fetchApprovedProperties.mock.calls[0][0];
      expect(sent.bedrooms).toBeUndefined();
      expect(sent.min_bedrooms).toBeUndefined();
    });
  });

  it('answers an unknown tool with an error instead of running anything', async () => {
    post
      .mockResolvedValueOnce(toolCallResponse({}, 'delete_everything'))
      .mockResolvedValueOnce(textResponse('ok'));

    await service.assistant('anything');

    expect(propertyService.fetchApprovedProperties).not.toHaveBeenCalled();
    expect(toolResultSentOn(1).response.error).toContain('Unknown tool');
  });

  it('runs at most 3 tool calls in one round and rejects the rest', async () => {
    post
      .mockResolvedValueOnce({
        data: {
          candidates: [
            {
              content: {
                parts: [1, 2, 3, 4].map((n) => ({
                  functionCall: { name: 'search_properties', args: { location: `a${n}` } },
                })),
              },
            },
          ],
        },
      })
      .mockResolvedValueOnce(textResponse('ok'));

    await service.assistant('anything');

    expect(propertyService.fetchApprovedProperties).toHaveBeenCalledTimes(3);
    const parts = post.mock.calls[1][1].contents[2].parts;
    expect(parts).toHaveLength(4);
    expect(parts[3].functionResponse.response.error).toContain('Too many');
  });

  it('stops a looping model after 3 rounds by switching the tool off', async () => {
    post
      .mockResolvedValueOnce(toolCallResponse({ location: 'a' }))
      .mockResolvedValueOnce(toolCallResponse({ location: 'b' }))
      .mockResolvedValueOnce(toolCallResponse({ location: 'c' }))
      .mockResolvedValueOnce(textResponse('Final answer'));

    await expect(service.assistant('anything')).resolves.toBe('Final answer');

    expect(post).toHaveBeenCalledTimes(4);
    expect(post.mock.calls[0][1].toolConfig).toBeUndefined();
    expect(post.mock.calls[3][1].toolConfig).toEqual({
      functionCallingConfig: { mode: 'NONE' },
    });
  });

  it('is not limited to Nigeria in its instructions', async () => {
    await service.assistant('What is a mortgage?');

    const text = post.mock.calls[0][1].system_instruction.parts[0].text;
    expect(text).not.toContain('real estate in Nigeria');
    expect(text).toContain('state its country and currency');
  });

  it('fails before database work when the AI key is missing', async () => {
    const config = {
      get: jest.fn((key: string) =>
        key === 'googleAi.model' ? 'gemini-test-model' : undefined,
      ),
    } as unknown as ConfigService;
    const unavailableService = new AiService(
      config,
      propertyService as unknown as PropertyService,
    );

    await expect(
      unavailableService.assistant('Find available homes in Lekki'),
    ).rejects.toThrow(ServiceUnavailableException);
    expect(propertyService.fetchApprovedProperties).not.toHaveBeenCalled();
  });

  it('does not ask Gemini to answer when the property lookup fails', async () => {
    propertyService.fetchApprovedProperties.mockRejectedValue(
      new Error('database offline'),
    );
    post.mockResolvedValueOnce(toolCallResponse({ location: 'Lekki' }));

    await expect(
      service.assistant('Find available homes in Lekki'),
    ).rejects.toThrow(ServiceUnavailableException);
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('rejects an empty Gemini response', async () => {
    post.mockResolvedValue({ data: { candidates: [] } });

    await expect(service.assistant('What is a mortgage?')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  // ─────────────── Gemini call behaviour ───────────────

  it('sends the API key in the URL query params, never in a header', async () => {
    await service.assistant('What is a mortgage?');

    const requestConfig = post.mock.calls[0][2];
    expect(requestConfig.params).toEqual({
      key: 'test-api-key',
    });
    expect(requestConfig.headers['x-goog-api-key']).toBeUndefined();
  });

  it('sends a low temperature and an output token cap to Gemini', async () => {
    await service.assistant('What is a mortgage?');

    const requestBody = post.mock.calls[0][1];
    expect(requestBody.generationConfig).toEqual({
      temperature: 0.2,
      maxOutputTokens: 1024,
    });
  });

  it('keeps the assistant on-topic via the system instruction', async () => {
    await service.assistant('What is a mortgage?');

    const requestBody = post.mock.calls[0][1];
    expect(requestBody.system_instruction.parts[0].text).toContain(
      'politely decline',
    );
  });

  it('hides Gemini block reasons from the client', async () => {
    post.mockResolvedValue({
      data: { promptFeedback: { blockReason: 'PROHIBITED_CONTENT' } },
    });

    const attempt = service.assistant('What is a mortgage?');

    await expect(attempt).rejects.toThrow(ServiceUnavailableException);
    await expect(attempt).rejects.not.toThrow(/PROHIBITED_CONTENT/);
  });

  it('rejects a reply that Gemini stopped for safety reasons', async () => {
    post.mockResolvedValue({
      data: {
        candidates: [
          {
            finishReason: 'SAFETY',
            content: { parts: [{ text: 'partial text' }] },
          },
        ],
      },
    });

    await expect(service.assistant('What is a mortgage?')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('still returns the text when the reply was cut off by the token limit', async () => {
    post.mockResolvedValue({
      data: {
        candidates: [
          {
            finishReason: 'MAX_TOKENS',
            content: { parts: [{ text: 'A long answer that got cut' }] },
          },
        ],
      },
    });

    await expect(service.assistant('What is a mortgage?')).resolves.toBe(
      'A long answer that got cut',
    );
  });

  it('retries once when Gemini is temporarily unavailable, then succeeds', async () => {
    post
      .mockRejectedValueOnce(axiosError(503))
      .mockResolvedValueOnce(textResponse('Recovered answer'));

    await expect(service.assistant('What is a mortgage?')).resolves.toBe(
      'Recovered answer',
    );
    expect(post).toHaveBeenCalledTimes(2);
  });

  it('gives up after one retry if Gemini keeps failing', async () => {
    post.mockRejectedValue(axiosError(503));

    await expect(service.assistant('What is a mortgage?')).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(post).toHaveBeenCalledTimes(2);
  });

  it('does not retry errors that will fail every time (e.g. bad API key)', async () => {
    post.mockRejectedValue(axiosError(403));

    await expect(service.assistant('What is a mortgage?')).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(post).toHaveBeenCalledTimes(1);
  });
});