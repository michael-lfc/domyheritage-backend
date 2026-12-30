import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';

import { AiController } from '../src/ai/ai.controller';
import { AiService } from '../src/ai/ai.service';
import { JwtGuard } from '../src/common/guards/jwt.guard';
import { ResponseInterceptor } from '../src/common/interceptors/response.interceptor';
import { PropertyService } from '../src/property/property.service';

/**
 * Full-stack AI assistant test: real HTTP request -> real controller ->
 * real AiService (tool loop, argument checks, result building).
 *
 * Only the two outside systems are faked:
 *   - Gemini (the HTTP client's `post`), so no key or network is needed
 *   - PropertyService (the database)
 *
 * The existing ai.e2e-spec.ts mocks AiService itself and only covers the
 * HTTP boundary. This file proves the pieces work together.
 */
describe('AI Assistant tool calling (e2e)', () => {
  let app: INestApplication;
  let post: jest.Mock;
  let fetchApprovedProperties: jest.Mock;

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

  const text = (value: string) => ({
    data: { candidates: [{ content: { parts: [{ text: value }] } }] },
  });

  const toolCall = (args: Record<string, unknown>) => ({
    data: {
      candidates: [
        {
          content: {
            role: 'model',
            parts: [{ functionCall: { name: 'search_properties', args } }],
          },
        },
      ],
    },
  });

  const ask = (prompt: string) =>
    request(app.getHttpServer())
      .post('/api/v1/ai/assistant')
      .set('Authorization', 'Bearer test-token')
      .send({ prompt });

  beforeAll(async () => {
    fetchApprovedProperties = jest.fn();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [AiController],
      providers: [
        AiService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) =>
              ({
                'googleAi.apiKey': 'test-api-key',
                'googleAi.model': 'gemini-test-model',
                'googleAi.baseUrl': 'https://aiplatform.googleapis.com/v1',
              })[key],
          },
        },
        { provide: PropertyService, useValue: { fetchApprovedProperties } },
      ],
    })
      .overrideGuard(JwtGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest().user = { id: 'user-123' };
          return true;
        },
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalInterceptors(new ResponseInterceptor());
    await app.init();
  }, 60000);

  beforeEach(() => {
    fetchApprovedProperties.mockReset().mockResolvedValue({
      data: [property],
      meta: { total: 1, page: 1, limit: 5, total_pages: 1 },
    });

    // Swap the real HTTP client for a fake Gemini.
    post = jest.fn();
    (app.get(AiService) as any).http = { post };
  });

  afterAll(async () => {
    await app.close();
  });

  it('answers a listing question by searching the database and grounding the reply', async () => {
    post
      .mockResolvedValueOnce(
        toolCall({ location: 'Lekki', category: 'rent', available_only: true }),
      )
      .mockResolvedValueOnce(text('There is one flat in Lekki.'));

    const response = await ask(
      'What flats are available to rent in Lekki?',
    ).expect(201);

    expect(response.body).toEqual({
      success: true,
      data: { response: 'There is one flat in Lekki.' },
    });

    expect(fetchApprovedProperties).toHaveBeenCalledWith(
      expect.objectContaining({
        search: 'Lekki',
        category: 'rent',
        availability_status: 'available',
        worldwide: true,
        limit: 5,
      }),
    );

    // The database result must be what Gemini saw before answering.
    const secondRequest = post.mock.calls[1][1];
    const toolResult =
      secondRequest.contents[secondRequest.contents.length - 1].parts[0]
        .functionResponse;
    expect(toolResult.response.listings[0]).toMatchObject({
      title: 'Lekki Family Home',
      location: 'Lekki, Lagos, Nigeria',
      price: 'NGN 2,500,000',
    });
  });

  it('answers a general question without touching the database', async () => {
    post.mockResolvedValueOnce(text('A mortgage is a loan for a property.'));

    const response = await ask('What is a mortgage?').expect(201);

    expect(response.body.data.response).toBe(
      'A mortgage is a loan for a property.',
    );
    expect(fetchApprovedProperties).not.toHaveBeenCalled();
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('searches the country the model extracted instead of Nigeria', async () => {
    post
      .mockResolvedValueOnce(
        toolCall({
          location: 'Accra',
          country_code: 'GH',
          currency: 'USD',
          max_price: 150000,
        }),
      )
      .mockResolvedValueOnce(text('ok'));

    await ask('Flats in Accra, Ghana under $150k').expect(201);

    expect(fetchApprovedProperties).toHaveBeenCalledWith(
      expect.objectContaining({
        country_code: 'GH',
        currency: 'USD',
        max_price: 150000,
        worldwide: false,
      }),
    );
  });

  it('asks for the currency instead of searching a worldwide price range', async () => {
    post.mockResolvedValueOnce(toolCall({ max_price: 150000 }));

    const response = await ask('Homes under 150000').expect(201);

    expect(response.body.data.response).toMatch(/currency/i);
    expect(fetchApprovedProperties).not.toHaveBeenCalled();
    // Stateless: the question goes straight back, no second Gemini call.
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('does not infer a currency from the country when a price has no currency', async () => {
    post.mockResolvedValueOnce(
      toolCall({ location: 'Accra', country_code: 'GH', max_price: 150000 }),
    );

    const response = await ask('Flats in Accra, Ghana under 150000').expect(201);

    expect(response.body.data.response).toMatch(/currency/i);
    expect(fetchApprovedProperties).not.toHaveBeenCalled();
  });

  it('applies an explicit currency to a worldwide price search', async () => {
    post
      .mockResolvedValueOnce(toolCall({ max_price: 150000, currency: 'USD' }))
      .mockResolvedValueOnce(text('ok'));

    await ask('Homes worldwide under $150k').expect(201);

    expect(fetchApprovedProperties).toHaveBeenCalledWith(
      expect.objectContaining({
        currency: 'USD',
        max_price: 150000,
        worldwide: true,
      }),
    );
  });

  it('drops an invalid currency code and asks for the currency', async () => {
    post.mockResolvedValueOnce(toolCall({ max_price: 150000, currency: 'XYZ' }));

    const response = await ask('Homes under 150000 XYZ').expect(201);

    expect(response.body.data.response).toMatch(/currency/i);
    expect(fetchApprovedProperties).not.toHaveBeenCalled();
  });

  it('still searches worldwide when there is no price filter', async () => {
    post
      .mockResolvedValueOnce(toolCall({ location: 'Accra', min_bedrooms: 3 }))
      .mockResolvedValueOnce(text('ok'));

    await ask('3+ bedroom homes in Accra').expect(201);

    expect(fetchApprovedProperties).toHaveBeenCalledWith(
      expect.objectContaining({ min_bedrooms: 3, worldwide: true }),
    );
  });

  it('does not send a fractional bedroom count to the database', async () => {
    post
      .mockResolvedValueOnce(toolCall({ location: 'Lekki', bedrooms: 3.9 }))
      .mockResolvedValueOnce(text('ok'));

    await ask('3.9 bedroom homes in Lekki').expect(201);

    const sent = fetchApprovedProperties.mock.calls[0][0];
    expect(sent.bedrooms).toBeUndefined();
  });

  it('flags mixed currencies in results that were searched without a price', async () => {
    fetchApprovedProperties.mockResolvedValue({
      data: [property, { ...property, id: 'p2', currency: 'USD', country: 'Ghana' }],
      meta: { total: 2, page: 1, limit: 5, total_pages: 1 },
    });
    post
      .mockResolvedValueOnce(toolCall({ location: 'Lekki' }))
      .mockResolvedValueOnce(text('ok'));

    await ask('Show apartments').expect(201);

    const secondRequest = post.mock.calls[1][1];
    const toolResult =
      secondRequest.contents[secondRequest.contents.length - 1].parts[0]
        .functionResponse;
    expect(toolResult.response.notes.join(' ')).toContain(
      'different currencies (NGN, USD)',
    );
  });

  it('returns 503 and does not ask Gemini to answer when the database fails', async () => {
    fetchApprovedProperties.mockRejectedValue(new Error('database offline'));
    post.mockResolvedValueOnce(toolCall({ location: 'Lekki' }));

    const response = await ask('Flats in Lekki').expect(503);

    expect(response.body.message).toContain(
      'Property search is temporarily unavailable',
    );
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('returns a generic 503 when Gemini blocks the prompt, without leaking the reason', async () => {
    post.mockResolvedValueOnce({
      data: { promptFeedback: { blockReason: 'PROHIBITED_CONTENT' } },
    });

    const response = await ask('anything').expect(503);

    expect(JSON.stringify(response.body)).not.toContain('PROHIBITED_CONTENT');
  });
});