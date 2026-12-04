import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateProgressTables1764806500000 implements MigrationInterface {
  public name = 'CreateProgressTables1764806500000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "player_progress" (
        "user_id" uuid NOT NULL,
        "game_id" character varying(32) NOT NULL,
        "best_score" integer NOT NULL DEFAULT 0,
        "achieved_at" TIMESTAMP WITH TIME ZONE NULL,
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        CONSTRAINT "PK_player_progress" PRIMARY KEY ("user_id", "game_id"),
        CONSTRAINT "FK_player_progress_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "CHK_player_progress_best_score" CHECK ("best_score" >= 0)
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_player_progress_ranking" ON "player_progress" ("game_id", "best_score" DESC, "achieved_at" ASC, "user_id" ASC)`,
    );

    await queryRunner.query(`
      CREATE TABLE "player_level_records" (
        "user_id" uuid NOT NULL,
        "game_id" character varying(32) NOT NULL,
        "level_number" integer NOT NULL,
        "stars" smallint NOT NULL,
        "best_score" integer NOT NULL DEFAULT 0,
        "fewest_moves" integer NULL,
        "shortest_time_ms" integer NULL,
        "achieved_at" TIMESTAMP WITH TIME ZONE NULL,
        CONSTRAINT "PK_player_level_records" PRIMARY KEY ("user_id", "game_id", "level_number"),
        CONSTRAINT "FK_player_level_records_progress" FOREIGN KEY ("user_id", "game_id") REFERENCES "player_progress"("user_id", "game_id") ON DELETE CASCADE,
        CONSTRAINT "CHK_player_level_records_level_number" CHECK ("level_number" >= 1),
        CONSTRAINT "CHK_player_level_records_stars" CHECK ("stars" BETWEEN 1 AND 3),
        CONSTRAINT "CHK_player_level_records_best_score" CHECK ("best_score" >= 0),
        CONSTRAINT "CHK_player_level_records_fewest_moves" CHECK ("fewest_moves" IS NULL OR "fewest_moves" >= 1),
        CONSTRAINT "CHK_player_level_records_shortest_time_ms" CHECK ("shortest_time_ms" IS NULL OR "shortest_time_ms" >= 0)
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_player_level_records_ranking" ON "player_level_records" ("game_id", "level_number", "best_score" DESC, "achieved_at" ASC, "user_id" ASC)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_player_level_records_ranking"`);
    await queryRunner.query(`DROP TABLE "player_level_records"`);
    await queryRunner.query(`DROP INDEX "IDX_player_progress_ranking"`);
    await queryRunner.query(`DROP TABLE "player_progress"`);
  }
}
