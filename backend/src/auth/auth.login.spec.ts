import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';

describe('AuthService login', () => {
  const users = { findOne: jest.fn() };
  const service = new (AuthService as any)(users) as AuthService;
  const dto = { email: 'a@example.com', password: 'secret123' };

  it('rejects an unknown email', async () => {
    users.findOne.mockResolvedValue(null);
    await expect(service.login(dto)).rejects.toThrow(UnauthorizedException);
  });

  it('rejects a wrong password', async () => {
    users.findOne.mockResolvedValue({ passwordHash: await bcrypt.hash('other', 4) });
    await expect(service.login(dto)).rejects.toThrow(UnauthorizedException);
  });

  it('rejects an unverified user', async () => {
    users.findOne.mockResolvedValue({ passwordHash: await bcrypt.hash(dto.password, 4), isVerified: false });
    await expect(service.login(dto)).rejects.toThrow(ForbiddenException);
  });
});
