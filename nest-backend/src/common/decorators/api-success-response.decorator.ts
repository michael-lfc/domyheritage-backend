import { applyDecorators, Type } from '@nestjs/common';
import {
  ApiExtraModels,
  ApiResponse,
  getSchemaPath,
} from '@nestjs/swagger';

export function ApiSuccessResponse<T extends Type<unknown>>(
  dto: T,
  options: {
    status?: number;
    description?: string;
  } = {},
) {
  const {
    status = 200,
    description = 'Request successful',
  } = options;

  return applyDecorators(
    ApiExtraModels(dto),
    ApiResponse({
      status,
      description,
      schema: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            example: true,
          },
          data: {
            $ref: getSchemaPath(dto),
          },
        },
      },
    }),
  );
}

export function ApiSuccessArrayResponse<T extends Type<unknown>>(
  dto: T,
  options: {
    status?: number;
    description?: string;
  } = {},
) {
  const {
    status = 200,
    description = 'Request successful',
  } = options;

  return applyDecorators(
    ApiExtraModels(dto),
    ApiResponse({
      status,
      description,
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'array',
            items: { $ref: getSchemaPath(dto) },
          },
        },
      },
    }),
  );
}