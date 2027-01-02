import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn, Index, Check } from 'typeorm';
import { Project } from '../projects/project.entity';

export type SprintStatus = 'planned' | 'active' | 'completed';

@Entity()
@Check('CHK_sprint_status', `"status" IN ('planned', 'active', 'completed')`)
// At most one active sprint per project, enforced by the database.
@Index('IDX_sprint_one_active', ['projectId'], { unique: true, where: `"status" = 'active'` })
export class Sprint {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => Project, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'projectId', foreignKeyConstraintName: 'FK_sprint_project' })
  project!: Project;

  @Column()
  projectId!: string;

  @Column()
  name!: string;

  @Column({ type: 'date' })
  startDate!: string;

  @Column({ type: 'date' })
  endDate!: string;

  @Column({ type: 'varchar', default: 'planned' })
  status!: SprintStatus;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ default: false })
  isArchived!: boolean;

  @CreateDateColumn()
  createdAt!: Date;
}
