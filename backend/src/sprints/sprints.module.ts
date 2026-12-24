import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Sprint } from './sprint.entity';
import { ProjectMember } from '../projects/project-member.entity';
import { SprintsService } from './sprints.service';
import { SprintsController } from './sprints.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Sprint, ProjectMember])],
  controllers: [SprintsController],
  providers: [SprintsService],
})
export class SprintsModule {}
