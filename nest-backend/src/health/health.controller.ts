import { Controller, Get } from '@nestjs/common';
import { HealthCheckService, HealthCheck, MemoryHealthIndicator } from '@nestjs/terminus';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { PrismaHealthIndicator } from './indicators/prisma.health';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private health: HealthCheckService,
    private prismaHealth: PrismaHealthIndicator,
    private memory: MemoryHealthIndicator,
  ) {}

  @Get()
  @HealthCheck()
  @ApiOperation({ summary: 'Check API, database, and memory health' })
  @ApiResponse({
    status: 200,
    description: 'All checks passed — API, database, and memory are healthy',
    schema: {
      example: {
        status: 'ok',
        info: {
          database: { status: 'up' },
          memory_heap: { status: 'up' },
        },
        error: {},
        details: {
          database: { status: 'up' },
          memory_heap: { status: 'up' },
        },
      },
    },
  })
  @ApiResponse({
    status: 503,
    description: 'One or more checks failed — e.g. database unreachable or heap over threshold',
    schema: {
      example: {
        status: 'error',
        info: {
          memory_heap: { status: 'up' },
        },
        error: {
          database: { status: 'down', message: "Can't reach database server" },
        },
        details: {
          database: { status: 'down', message: "Can't reach database server" },
          memory_heap: { status: 'up' },
        },
      },
    },
  })
  check() {
    return this.health.check([
      () => this.prismaHealth.isHealthy('database'),
      () => this.memory.checkHeap('memory_heap', 300 * 1024 * 1024), // 300MB threshold
    ]);
  }
}