import { ConflictException } from '@nestjs/common';
import { AuthService } from './auth.service';

describe('AuthService register', () => {
  const users = { findOne: jest.fn(), create: jest.fn((v) => v), save: jest.fn(), update: jest.fn() };
  const jwt = { signAsync: jest.fn().mockResolvedValue('token') };
  const config = { get: jest.fn().mockReturnValue('value') };
  const mail = { sendVerificationEmail: jest.fn() };
  const service = new (AuthService as any)(users, {}, {}, jwt, config, mail) as AuthService;
  const dto = { name: 'A', email: 'a@example.com', password: 'secret123' };

  beforeEach(() => jest.clearAllMocks());

  it('rejects an email that is already used', async () => {
    users.findOne.mockResolvedValue({ id: 'u1' });
    await expect(service.register(dto)).rejects.toThrow(ConflictException);
    expect(users.save).not.toHaveBeenCalled();
  });

  it('hashes the password and does not return the hash', async () => {
    users.findOne.mockResolvedValue(null);
    users.save.mockImplementation(async (u) => ({ id: 'u1', ...u }));
    const result = await service.register(dto);
    expect(users.save.mock.calls[0][0].passwordHash).not.toBe(dto.password);
    expect(result).not.toHaveProperty('passwordHash');
  });
});
