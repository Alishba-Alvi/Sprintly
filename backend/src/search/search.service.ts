import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { Issue } from '../issues/issue.entity';
import { Project } from '../projects/project.entity';
import { ProjectMember } from '../projects/project-member.entity';

@Injectable()
export class SearchService {
  constructor(
    @InjectRepository(Project) private projects: Repository<Project>,
    @InjectRepository(Issue) private issues: Repository<Issue>,
  ) {}

  async search(userId: string, q: string) {
    // Treat % and _ as ordinary characters.
    const term = `%${q.trim().replace(/[\\%_]/g, '\\$&')}%`;

    // The join on ProjectMember keeps results to the user's own projects.
    const projects = await this.projects
      .createQueryBuilder('p')
      .innerJoin(ProjectMember, 'm', 'm.projectId = p.id AND m.userId = :userId', { userId })
      .where('p.isArchived = false')
      .andWhere(new Brackets((w) => w.where('p.name ILIKE :term').orWhere('p.key ILIKE :term')))
      .setParameter('term', term)
      .orderBy('p.name', 'ASC')
      .take(5)
      .getMany();

    const issues = q.trim()
      ? await this.issues
          .createQueryBuilder('i')
          .innerJoin('i.project', 'p')
          .innerJoin(ProjectMember, 'm', 'm.projectId = p.id AND m.userId = :userId', { userId })
          .where('p.isArchived = false')
          .andWhere(new Brackets((w) => w.where('i.title ILIKE :term').orWhere('i.key ILIKE :term')))
          .setParameter('term', term)
          .orderBy('i.updatedAt', 'DESC')
          .take(8)
          .getMany()
      : [];

    return {
      projects: projects.map(({ id, key, name }) => ({ id, key, name })),
      issues: issues.map(({ id, key, title, projectId }) => ({ id, key, title, projectId })),
    };
  }
}
