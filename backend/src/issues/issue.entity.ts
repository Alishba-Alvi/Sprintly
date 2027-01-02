import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  ManyToMany,
  JoinColumn,
  JoinTable,
  CreateDateColumn,
  UpdateDateColumn,
  Unique,
  Index,
} from 'typeorm';
import { Project } from '../projects/project.entity';
import { User } from '../users/user.entity';
import { Label } from './label.entity';
import { Sprint } from '../sprints/sprint.entity';

export type IssueType = 'task' | 'bug' | 'story' | 'epic';
export type IssueStatus = 'to_do' | 'in_progress' | 'in_review' | 'done';
export type IssuePriority = 'low' | 'medium' | 'high' | 'critical';

@Entity()
@Unique(['project', 'number'])
// Every issue list query filters by projectId (always) and often by
// status too (board grouping, the ?status= filter on findAll). Postgres
// does not auto-index foreign-key columns, so without this every one of
// those queries was doing a sequential scan once the table grows past a
// trivial size.
@Index('IDX_issue_projectId_status', ['projectId', 'status'])
export class Issue {
  @Column({ type: 'int', nullable: true })
  storyPoints!: number | null;

  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => Project, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'projectId' })
  project!: Project;

  @Column()
  projectId!: string;

  @Column()
  number!: number;

  @Column()
  key!: string;

  @Column()
  title!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ type: 'varchar' })
  type!: IssueType;

  @Column({ type: 'varchar', default: 'to_do' })
  status!: IssueStatus;

  @Column({ type: 'varchar' })
  priority!: IssuePriority;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'reporterId' })
  reporter!: User | null;

  @Column({ nullable: true })
  reporterId!: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'assigneeId' })
  assignee!: User | null;

  @Column({ nullable: true })
  assigneeId!: string | null;

  @ManyToOne(() => Issue, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'epicId' })
  epic!: Issue | null;

  @Column({ nullable: true })
  epicId!: string | null;

  @ManyToOne(() => Sprint, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'sprintId', foreignKeyConstraintName: 'FK_issue_sprint' })
  sprint!: Sprint | null;

  @Column({ type: 'uuid', nullable: true })
  sprintId!: string | null;

  @ManyToMany(() => Label, (label) => label.issues)
  @JoinTable({
    name: 'issue_labels',
    joinColumn: { name: 'issueId', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'labelId', referencedColumnName: 'id' },
  })
  labels!: Label[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
