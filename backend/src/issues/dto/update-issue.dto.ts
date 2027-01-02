import { IsString, IsIn, MinLength, MaxLength, IsOptional, IsUUID, ValidateIf } from 'class-validator';
import { Transform } from 'class-transformer';
import type { IssueType, IssuePriority } from '../issue.entity';

// Unlike IsOptional, this still validates null: these columns cannot be cleared.
const ifSent = () => ValidateIf((_, value) => value !== undefined);

export class UpdateIssueDto {
  @IsOptional()
  @IsIn([1, 2, 3, 5, 8, 13])
  storyPoints?: number | null;

  @ifSent()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @ifSent()
  @IsIn(['task', 'bug', 'story', 'epic'])
  type?: IssueType;

  @ifSent()
  @IsIn(['low', 'medium', 'high', 'critical'])
  priority?: IssuePriority;

  @IsOptional()
  @IsUUID()
  assigneeId?: string | null;

  @IsOptional()
  @IsUUID()
  epicId?: string | null;

  @IsOptional()
  @IsUUID()
  sprintId?: string | null;

  @IsOptional()
  @IsUUID(undefined, { each: true })
  labelIds?: string[];
}