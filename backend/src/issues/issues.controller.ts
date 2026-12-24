import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import type { Request } from 'express';
import { IssuesService } from './issues.service';
import { CreateIssueDto } from './dto/create-issue.dto';
import { UpdateIssueDto } from './dto/update-issue.dto';
import { ListIssuesDto } from './dto/list-issues.dto';
import { TransitionIssueDto } from './dto/transition-issue.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ProjectMemberGuard } from '../projects/project-member.guard';
import { ProjectLeadGuard } from '../projects/project-lead.guard';
import { ProjectWriteGuard } from '../projects/project-write.guard';

@ApiTags('Issues')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ProjectMemberGuard)
@Controller('projects/:projectId/issues')
export class IssuesController {
  constructor(private issuesService: IssuesService) {}

  @UseGuards(ProjectWriteGuard)
  @Post()
  create(
    @Param('projectId') projectId: string,
    @Body() dto: CreateIssueDto,
    @Req() req: Request,
  ) {
    const user = req.user as { userId: string };
    return this.issuesService.create(projectId, dto, user.userId);
  }

  @Get()
  findAll(@Param('projectId') projectId: string, @Query() query: ListIssuesDto) {
    return this.issuesService.findAll(projectId, query);
  }

  // IMPORTANT: this must be declared BEFORE the `:issueId` route below.
  // Nest matches routes in declaration order, and `:issueId` is a
  // catch-all path segment — if it came first, a request to
  // GET /projects/:projectId/issues/board would be swallowed by
  // findOne() with issueId="board" instead of reaching this handler.
  @ApiOperation({
    summary: 'Get the Kanban board',
    description:
      'Returns every issue in the project grouped into its status column (to_do, in_progress, in_review, done). Not paginated — see the code comment on IssuesService.getBoard() for why. To move a card between columns, call PATCH .../issues/:issueId/transition, not this endpoint.',
  })
  @Get('board')
  getBoard(@Param('projectId') projectId: string) {
    return this.issuesService.getBoard(projectId);
  }

  @Get(':issueId')
  findOne(@Param('projectId') projectId: string, @Param('issueId') issueId: string) {
    return this.issuesService.findOne(projectId, issueId);
  }

  @UseGuards(ProjectWriteGuard)
  @Patch(':issueId')
  update(
    @Param('projectId') projectId: string,
    @Param('issueId') issueId: string,
    @Body() dto: UpdateIssueDto,
    @Req() req: Request,
  ) {
    const user = req.user as { userId: string };
    return this.issuesService.update(projectId, issueId, dto, user.userId);
  }

  @ApiOperation({
    summary: 'Transition an issue status',
    description:
      'Validates the from-to move against the allowed status graph and logs a status_changed activity entry. This is also what the Kanban board (GET .../issues/board) uses to move a card between columns - there is no separate "move" endpoint.',
  })
  @UseGuards(ProjectWriteGuard)
  @Patch(':issueId/transition')
  transition(
    @Param('projectId') projectId: string,
    @Param('issueId') issueId: string,
    @Body() dto: TransitionIssueDto,
    @Req() req: Request,
  ) {
    const user = req.user as { userId: string };
    return this.issuesService.transition(projectId, issueId, dto, user.userId);
  }

  @UseGuards(ProjectLeadGuard)
  @Delete(':issueId')
  remove(@Param('projectId') projectId: string, @Param('issueId') issueId: string) {
    return this.issuesService.remove(projectId, issueId);
  }
}