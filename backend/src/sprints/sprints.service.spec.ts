import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Not } from 'typeorm';
import { SprintsService } from './sprints.service';
import { Issue } from '../issues/issue.entity';

describe('SprintsService', () => {
  const repo = {
    create: jest.fn((v) => v),
    save: jest.fn((v) => Promise.resolve(v)),
    findOneBy: jest.fn(),
    existsBy: jest.fn(),
    find: jest.fn(),
  };
  const manager = { update: jest.fn(), save: jest.fn((v) => Promise.resolve(v)) };
  const dataSource = { transaction: jest.fn((work) => work(manager)) };
  const service = new SprintsService(repo as any, dataSource as any);

  beforeEach(() => jest.clearAllMocks());

  it('rejects an end date before the start date', () => {
    const dto = { name: 'S1', startDate: '2027-01-08', endDate: '2027-01-01' };
    expect(() => service.create('p1', dto)).toThrow(BadRequestException);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('starts a planned sprint', async () => {
    repo.findOneBy.mockResolvedValue({ id: 's1', status: 'planned' });
    repo.existsBy.mockResolvedValue(false);
    await expect(service.start('p1', 's1')).resolves.toMatchObject({ status: 'active' });
  });

  it('does not allow a second active sprint', async () => {
    repo.findOneBy.mockResolvedValue({ id: 's2', status: 'planned' });
    repo.existsBy.mockResolvedValue(true);
    await expect(service.start('p1', 's2')).rejects.toThrow(ConflictException);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('returns unfinished issues to the backlog on completion', async () => {
    repo.findOneBy.mockResolvedValue({ id: 's1', status: 'active' });
    await expect(service.complete('p1', 's1')).resolves.toMatchObject({ status: 'completed' });
    expect(manager.update).toHaveBeenCalledWith(
      Issue,
      { sprintId: 's1', status: Not('done') },
      { sprintId: null },
    );
  });

  it('only completes an active sprint', async () => {
    repo.findOneBy.mockResolvedValue({ id: 's1', status: 'planned' });
    await expect(service.complete('p1', 's1')).rejects.toThrow(ConflictException);
  });

  it('cannot start a sprint from another project', async () => {
    repo.findOneBy.mockResolvedValue(null);
    await expect(service.start('p1', 'other')).rejects.toThrow(NotFoundException);
    expect(repo.findOneBy).toHaveBeenCalledWith({ id: 'other', projectId: 'p1' });
  });
});
