import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSprintDetailsAndProjectDeadline1790000000000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "sprint" ADD "description" text, ADD "isArchived" boolean NOT NULL DEFAULT false`);
    await q.query(`ALTER TABLE "project" ADD "deadline" date`);
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "project" DROP COLUMN "deadline"`);
    await q.query(`ALTER TABLE "sprint" DROP COLUMN "description", DROP COLUMN "isArchived"`);
  }
}
