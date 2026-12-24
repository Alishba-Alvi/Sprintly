import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateSprintTable1789700000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE "sprint" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "projectId" uuid NOT NULL, "name" character varying NOT NULL, "startDate" date NOT NULL, "endDate" date NOT NULL, "status" character varying NOT NULL DEFAULT 'planned', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_sprint_id" PRIMARY KEY ("id"), CONSTRAINT "CHK_sprint_status" CHECK ("status" IN ('planned', 'active', 'completed')), CONSTRAINT "FK_sprint_project" FOREIGN KEY ("projectId") REFERENCES "project"("id") ON DELETE CASCADE)`);
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_sprint_one_active" ON "sprint" ("projectId") WHERE "status" = 'active'`);
    await queryRunner.query(`ALTER TABLE "issue" ADD "sprintId" uuid`);
    await queryRunner.query(`ALTER TABLE "issue" ADD CONSTRAINT "FK_issue_sprint" FOREIGN KEY ("sprintId") REFERENCES "sprint"("id") ON DELETE SET NULL`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "issue" DROP CONSTRAINT "FK_issue_sprint"`);
    await queryRunner.query(`ALTER TABLE "issue" DROP COLUMN "sprintId"`);
    await queryRunner.query(`DROP TABLE "sprint"`);
  }
}
