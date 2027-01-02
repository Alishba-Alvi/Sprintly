import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, Not } from 'typeorm';
import { Sprint } from './sprint.entity';
import { Issue } from '../issues/issue.entity';
import { CreateSprintDto } from './create-sprint.dto';
import { UpdateSprintDto } from './update-sprint.dto';

@Injectable()
export class SprintsService {
  constructor(
    @InjectRepository(Sprint) private sprints: Repository<Sprint>,
    private dataSource: DataSource,
  ) {}

  findAll(projectId: string) {
    return this.sprints.find({ where: { projectId }, order: { startDate: 'ASC' } });
  }

  create(projectId: string, dto: CreateSprintDto) {
    if (new Date(dto.endDate) < new Date(dto.startDate)) {
      throw new BadRequestException('End date cannot be before start date');
    }
    return this.sprints.save(this.sprints.create({ ...dto, projectId }));
  }

  async start(projectId: string, id: string) {
    const sprint = await this.findOne(projectId, id);
    if (sprint.status !== 'planned') {
      throw new ConflictException('Only a planned sprint can be started');
    }
    if (await this.sprints.existsBy({ projectId, status: 'active' })) {
      throw new ConflictException('This project already has an active sprint');
    }
    sprint.status = 'active';
    return this.sprints.save(sprint);
  }

  async complete(projectId: string, id: string) {
    const sprint = await this.findOne(projectId, id);
    if (sprint.status !== 'active') {
      throw new ConflictException('Only an active sprint can be completed');
    }
    return this.dataSource.transaction(async (manager) => {
      // Unfinished issues go back to the backlog.
      await manager.update(Issue, { sprintId: id, status: Not('done') }, { sprintId: null });
      sprint.status = 'completed';
      return manager.save(sprint);
    });
  }

  async update(projectId: string, id: string, dto: UpdateSprintDto) {
    const sprint = await this.findOne(projectId, id);
    if (sprint.status === 'completed') throw new ConflictException('A completed sprint cannot be edited');
    Object.assign(sprint, dto);
    if (!sprint.name?.trim()) throw new BadRequestException('Sprint name is required');
    if (new Date(sprint.endDate) < new Date(sprint.startDate)) {
      throw new BadRequestException('End date cannot be before start date');
    }
    return this.sprints.save(sprint);
  }

  async archive(projectId: string, id: string) {
    const sprint = await this.findOne(projectId, id);
    if (sprint.status !== 'completed') throw new ConflictException('Only a completed sprint can be archived');
    sprint.isArchived = true;
    return this.sprints.save(sprint);
  }

  async remove(projectId: string, id: string) {
    const sprint = await this.findOne(projectId, id);
    if (sprint.status !== 'planned') throw new ConflictException('Only a planned sprint can be deleted');
    await this.dataSource.transaction(async (manager) => {
      await manager.update(Issue, { sprintId: id }, { sprintId: null });
      await manager.remove(sprint);
    });
  }

  private async findOne(projectId: string, id: string) {
    const sprint = await this.sprints.findOneBy({ id, projectId });
    if (!sprint) throw new NotFoundException('Sprint not found');
    return sprint;
  }
}
