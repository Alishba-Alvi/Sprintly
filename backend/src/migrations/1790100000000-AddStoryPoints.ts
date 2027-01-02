import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddStoryPoints1790100000000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "issue" ADD "storyPoints" integer`);
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "issue" DROP COLUMN "storyPoints"`);
  }
}
