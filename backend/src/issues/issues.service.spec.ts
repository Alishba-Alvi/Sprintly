import { IssuesService } from './issues.service';

describe('IssuesService', () => {
  const lastIssue = jest.fn();
  const manager = {
    findOne: jest.fn().mockResolvedValue({ id: 'p1', key: 'SPR' }),
    createQueryBuilder: () => ({
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      setLock: jest.fn().mockReturnThis(),
      getOne: lastIssue,
    }),
    create: jest.fn((_entity, v) => v),
    save: jest.fn((v) => Promise.resolve({ id: 'i1', ...v })),
  };
  const query = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn().mockResolvedValue([[], 45]),
  };
  const repo = { createQueryBuilder: () => query };
  const dataSource = { transaction: (work: any) => work(manager) };
  const service = new IssuesService(repo as any, {} as any, {} as any, dataSource as any);
  const dto = { title: 'T', type: 'task', priority: 'low' } as any;

  beforeEach(() => jest.clearAllMocks());

  it.each([
    [null, 'SPR-1'],
    [{ number: 7 }, 'SPR-8'],
  ])('numbers the next issue after %p as %s', async (last, key) => {
    lastIssue.mockResolvedValue(last);
    await expect(service.create('p1', dto, 'u1')).resolves.toMatchObject({ key });
  });

  it('paginates', async () => {
    const result = await service.findAll('p1', { page: 3, limit: 10 });
    expect(query.skip).toHaveBeenCalledWith(20);
    expect(query.take).toHaveBeenCalledWith(10);
    expect(result).toMatchObject({ total: 45, page: 3, limit: 10 });
  });
});
