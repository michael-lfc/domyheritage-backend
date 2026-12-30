import {
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AdminRegistrationService } from './admin-registration.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AdminRegistrationService', () => {
  const SECRET = 'a'.repeat(40);
  const dto = {
    first_name: 'Jane',
    last_name: 'Admin',
    email: 'Admin@Example.com',
    password: 'a-very-strong-passphrase',
  };

  let prisma: { user: { findUnique: jest.Mock; create: jest.Mock } };
  let secret: string | undefined;
  let service: AdminRegistrationService;

  beforeEach(() => {
    secret = SECRET;
    prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation(async ({ data }) => ({
          id: 'admin-1',
          ...data,
        })),
      },
    };
    const config = { get: jest.fn(() => secret) } as unknown as ConfigService;
    service = new AdminRegistrationService(
      prisma as unknown as PrismaService,
      config,
    );
  });

  it('creates an admin when the secret is correct', async () => {
    const result = await service.register(dto, SECRET);

    expect(prisma.user.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: 'admin@example.com',
        role: 'admin',
        is_verified: true,
        status: 'active',
      }),
    });
    expect(result.user.role).toBe('admin');
  });

  it('rejects a wrong or missing secret', async () => {
    await expect(service.register(dto, 'wrong')).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(service.register(dto, undefined)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('is disabled (404) when no secret is configured', async () => {
    secret = undefined;
    await expect(service.register(dto, SECRET)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('rejects a duplicate email', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({ id: 'x' });
    await expect(service.register(dto, SECRET)).rejects.toThrow(
      ConflictException,
    );
  });
});