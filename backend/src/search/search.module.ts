import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Issue } from '../issues/issue.entity';
import { Project } from '../projects/project.entity';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';

@Module({
  imports: [TypeOrmModule.forFeature([Project, Issue])],
  controllers: [SearchController],
  providers: [SearchService],
})
export class SearchModule {}
