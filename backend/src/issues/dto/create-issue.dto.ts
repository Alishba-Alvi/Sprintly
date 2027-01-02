import { IsString, IsIn, MinLength, MaxLength, IsOptional, IsUUID } from 'class-validator';
import { Transform } from 'class-transformer';
import type { IssueType, IssuePriority } from '../issue.entity';

export class CreateIssueDto {
  // Trimmed first, so a title of only spaces counts as empty.
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsIn(['task', 'bug', 'story', 'epic'])
  type!: IssueType;

  @IsIn(['low', 'medium', 'high', 'critical'])
  priority!: IssuePriority;

  @IsOptional()
  @IsUUID()
  epicId?: string;

  @IsOptional()
  @IsUUID()
  assigneeId?: string;

  @IsOptional()
  @IsUUID(undefined, { each: true })
  labelIds?: string[];
}