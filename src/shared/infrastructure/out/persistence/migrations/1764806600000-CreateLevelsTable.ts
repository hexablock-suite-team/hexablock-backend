import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateLevelsTable1764806600000 implements MigrationInterface {
  public name = 'CreateLevelsTable1764806600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "levels" (
        "game_id" character varying(32) NOT NULL,
        "level_number" integer NOT NULL,
        "difficulty" character varying(16) NOT NULL,
        "version" integer NOT NULL,
        "config" jsonb NOT NULL,
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        CONSTRAINT "PK_levels" PRIMARY KEY ("game_id", "level_number"),
        CONSTRAINT "CHK_levels_level_number" CHECK ("level_number" >= 1),
        CONSTRAINT "CHK_levels_difficulty" CHECK ("difficulty" IN ('EASY', 'MEDIUM', 'HARD')),
        CONSTRAINT "CHK_levels_version" CHECK ("version" >= 1)
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "levels"`);
  }
}
