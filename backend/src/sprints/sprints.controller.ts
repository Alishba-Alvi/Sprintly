import { Controller, Get, Post, Patch, Delete, Body, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ProjectMemberGuard } from '../projects/project-member.guard';
import { ProjectLeadGuard } from '../projects/project-lead.guard';
import { SprintsService } from './sprints.service';
import { CreateSprintDto } from './create-sprint.dto';
import { UpdateSprintDto } from './update-sprint.dto';

@ApiTags('Sprints')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ProjectMemberGuard)
@Controller('projects/:projectId/sprints')
export class SprintsController {
  constructor(private sprintsService: SprintsService) {}

  @Get()
  findAll(@Param('projectId') projectId: string) {
    return this.sprintsService.findAll(projectId);
  }

  @UseGuards(ProjectLeadGuard)
  @Post()
  create(@Param('projectId') projectId: string, @Body() dto: CreateSprintDto) {
    return this.sprintsService.create(projectId, dto);
  }

  @UseGuards(ProjectLeadGuard)
  @Patch(':sprintId')
  update(@Param('projectId') projectId: string, @Param('sprintId', ParseUUIDPipe) id: string, @Body() dto: UpdateSprintDto) {
    return this.sprintsService.update(projectId, id, dto);
  }

  @UseGuards(ProjectLeadGuard)
  @Post(':sprintId/archive')
  archive(@Param('projectId') projectId: string, @Param('sprintId', ParseUUIDPipe) id: string) {
    return this.sprintsService.archive(projectId, id);
  }

  @UseGuards(ProjectLeadGuard)
  @Delete(':sprintId')
  remove(@Param('projectId') projectId: string, @Param('sprintId', ParseUUIDPipe) id: string) {
    return this.sprintsService.remove(projectId, id);
  }

  @UseGuards(ProjectLeadGuard)
  @Post(':sprintId/start')
  start(@Param('projectId') projectId: string, @Param('sprintId', ParseUUIDPipe) id: string) {
    return this.sprintsService.start(projectId, id);
  }

  @UseGuards(ProjectLeadGuard)
  @Post(':sprintId/complete')
  complete(@Param('projectId') projectId: string, @Param('sprintId', ParseUUIDPipe) id: string) {
    return this.sprintsService.complete(projectId, id);
  }
}
