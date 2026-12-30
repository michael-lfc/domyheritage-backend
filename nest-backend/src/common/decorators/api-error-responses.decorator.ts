import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';

const DEFAULT_MESSAGES: Record<number, string> = {
  400: 'Validation failed or the request is not allowed in the current state',
  401: 'Missing, invalid or expired access token',
  403: 'You are not allowed to perform this action',
  404: 'Resource not found',
  409: 'Conflict with the current state of the resource',
};

const DESCRIPTIONS: Record<number, string> = {
  400: 'Bad request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not found',
  409: 'Conflict',
};

/**
 * Documents the global error envelope produced by HttpExceptionFilter:
 * `{ success: false, statusCode, message, timestamp, path }`.
 *
 * Pass an example message per status so the frontend sees realistic errors:
 *   @ApiErrorResponses({ 400: 'You already have an active application', 404: true })
 * `true` uses the default message for that status.
 */
export function ApiErrorResponses(
  statuses: Partial<Record<400 | 401 | 403 | 404 | 409, string | true>>,
) {
  return applyDecorators(
    ...Object.entries(statuses).map(([code, example]) => {
      const status = Number(code);
      const message = example === true ? DEFAULT_MESSAGES[status] : String(example);
      return ApiResponse({
        status,
        description: DESCRIPTIONS[status],
        schema: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            statusCode: { type: 'number', example: status },
            message: {
              oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
              example: message,
            },
            timestamp: { type: 'string', format: 'date-time', example: '2026-10-31T08:00:00.000Z' },
            path: { type: 'string', example: '/api/v1/example' },
          },
        },
      });
    }),
  );
}