import { MigrationInterface, QueryRunner } from "typeorm";

export class AddIssueProjectStatusIndex1789629137115 implements MigrationInterface {
    name = 'AddIssueProjectStatusIndex1789629137115'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE INDEX "IDX_issue_projectId_status" ON "issue" ("projectId", "status")`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_issue_projectId_status"`);
    }

}