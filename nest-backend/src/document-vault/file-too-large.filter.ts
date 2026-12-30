import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  PayloadTooLargeException,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { MAX_PRIVATE_DOCUMENT_SIZE } from '../upload/upload.service';

// Nest's FileInterceptor already converts Multer's LIMIT_FILE_SIZE error into a
// PayloadTooLargeException (413). This filter only replaces its generic
// "File too large" text with the real limit.
// Same response shape as HttpExceptionFilter so the frontend handles it the same way.
@Catch(PayloadTooLargeException)
export class FileTooLargeFilter implements ExceptionFilter {
  catch(_exception: PayloadTooLargeException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    response.status(HttpStatus.PAYLOAD_TOO_LARGE).json({
      success: false,
      statusCode: HttpStatus.PAYLOAD_TOO_LARGE,
      message: `File too large. Maximum size is ${MAX_PRIVATE_DOCUMENT_SIZE / 1024 / 1024} MB.`,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}