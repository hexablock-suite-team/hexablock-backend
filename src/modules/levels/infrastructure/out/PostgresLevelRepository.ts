import { Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import {
  DuplicateLevelIdError,
  GameId,
  GameVariantRegistry,
  VariantLevelConfig,
} from '../../../../shared/core/domain';
import { LevelDefinition } from '../../core/domain';
import { ILevelRepository, LEVELS_VARIANT_REGISTRY } from '../../ports/out';
import { LevelMapper } from './LevelMapper';
import { LevelOrmEntity } from './LevelOrmEntity';

const PG_UNIQUE_VIOLATION = '23505';
const LEVEL_ID_UNIQUE_INDEX = 'UQ_levels_game_level_id';

function isLevelIdUniqueViolation(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }
  const driverError = error.driverError as { code?: string; constraint?: string } | undefined;
  return (
    driverError?.code === PG_UNIQUE_VIOLATION && driverError.constraint === LEVEL_ID_UNIQUE_INDEX
  );
}

@Injectable()
export class PostgresLevelRepository implements ILevelRepository {
  constructor(
    @InjectRepository(LevelOrmEntity)
    private readonly ormRepository: Repository<LevelOrmEntity>,
    @Inject(LEVELS_VARIANT_REGISTRY)
    private readonly variantRegistry: GameVariantRegistry,
  ) {}

  public async findByGameIdOrdered(gameId: GameId): Promise<LevelDefinition<VariantLevelConfig>[]> {
    const rows = await this.ormRepository.find({
      where: { gameId: gameId.value },
      order: { levelNumber: 'ASC' },
    });
    return rows.map((row) => LevelMapper.toDomain(row, this.variantRegistry));
  }

  public async findByKey(
    gameId: GameId,
    levelNumber: number,
  ): Promise<LevelDefinition<VariantLevelConfig> | null> {
    const row = await this.ormRepository.findOne({
      where: { gameId: gameId.value, levelNumber },
    });
    return row ? LevelMapper.toDomain(row, this.variantRegistry) : null;
  }

  public async save(level: LevelDefinition<VariantLevelConfig>): Promise<void> {
    const orm = LevelMapper.toPersistence(level, this.variantRegistry);
    try {
      await this.ormRepository.save(orm);
    } catch (error) {
      throw this.translateWriteError(error, orm);
    }
  }

  public async saveIfNotExists(level: LevelDefinition<VariantLevelConfig>): Promise<boolean> {
    const orm = LevelMapper.toPersistence(level, this.variantRegistry);
    try {
      const rows = (await this.ormRepository.query(
        `INSERT INTO "levels" ("game_id", "level_number", "difficulty", "version", "config", "updated_at")
         VALUES ($1, $2, $3, $4, $5::jsonb, $6)
         ON CONFLICT ("game_id", "level_number") DO NOTHING
         RETURNING "game_id"`,
        [
          orm.gameId,
          orm.levelNumber,
          orm.difficulty,
          orm.version,
          JSON.stringify(orm.config),
          orm.updatedAt,
        ],
      )) as Array<{ game_id: string }>;
      return rows.length > 0;
    } catch (error) {
      throw this.translateWriteError(error, orm);
    }
  }

  private translateWriteError(error: unknown, orm: LevelOrmEntity): unknown {
    if (isLevelIdUniqueViolation(error)) {
      return new DuplicateLevelIdError(orm.gameId, String(orm.config.levelId));
    }
    return error;
  }
}
