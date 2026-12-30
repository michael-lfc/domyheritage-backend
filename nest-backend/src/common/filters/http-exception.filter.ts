import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    // Swagger UI asset files are redirected to a CDN (see docs/swagger.ts),
    // so a 404 here is just noise. Not worth logging.
    const isSwaggerAsset =
      status === HttpStatus.NOT_FOUND && request.url.startsWith('/api/docs/');

    if (!isSwaggerAsset) {
      if (status >= 500) {
        console.error(
          `🔥 ${request.method} ${request.url} -> ${status}`,
          exception,
        );
      } else {
        console.warn(`⚠️ ${request.method} ${request.url} -> ${status}`);
      }
    }

    const exceptionResponse =
      exception instanceof HttpException
        ? exception.getResponse()
        : 'Internal server error';

    const message =
      typeof exceptionResponse === 'object' &&
      'message' in (exceptionResponse as object)
        ? (exceptionResponse as any).message
        : exceptionResponse;

    response.status(status).json({
      success: false,
      statusCode: status,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}