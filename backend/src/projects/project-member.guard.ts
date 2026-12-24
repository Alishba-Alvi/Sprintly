import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Request } from 'express';
import { ProjectMember } from './project-member.entity';
import { isUUID } from 'class-validator';

@Injectable()
export class ProjectMemberGuard implements CanActivate {
  constructor(
    @InjectRepository(ProjectMember)
    private membersRepository: Repository<ProjectMember>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const user = request.user as { userId: string };
    const projectId = request.params.projectId as string;

  if (!isUUID(projectId)) {
  throw new BadRequestException('Invalid project ID');
}

    const membership = await this.membersRepository.findOne({
      where: { projectId, userId: user.userId },
      relations: { project: true },
    });

    if (!membership) {
      throw new ForbiddenException('You are not a member of this project');
    }

    if (membership.project.isArchived && request.method !== 'GET') {
      throw new ForbiddenException('This project is archived and read-only');
    }

    // attach so controllers/services can access the caller's role without re-querying
    request.projectMembership = membership;

    return true;
  }
}