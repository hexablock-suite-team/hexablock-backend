import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds a `parSeconds >= 1` CHECK and a partial unique index on `levelId` per variant (issue #7).
 * Uniqueness spans rows, so the index, not the domain parser, is the race-free source of truth.
 */
export class AddLevelParSecondsAndLevelIdConstraints1765497600000 implements MigrationInterface {
  public name = 'AddLevelParSecondsAndLevelIdConstraints1765497600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "levels"
      ADD CONSTRAINT "CHK_levels_par_seconds" CHECK (
        NOT ("config" ? 'parSeconds')
        OR (
          jsonb_typeof("config"->'parSeconds') = 'number'
          AND ("config"->>'parSeconds')::numeric >= 1
        )
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_levels_game_level_id"
      ON "levels" ("game_id", ("config"->>'levelId'))
      WHERE "config" ? 'levelId'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "UQ_levels_game_level_id"`);
    await queryRunner.query(`ALTER TABLE "levels" DROP CONSTRAINT "CHK_levels_par_seconds"`);
  }
}
