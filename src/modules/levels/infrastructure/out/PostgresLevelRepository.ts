import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GameId } from '../../../../shared/core/domain';
import { LevelDefinition } from '../../core/domain';
import { ILevelRepository } from '../../ports/out';
import { LevelMapper } from './LevelMapper';
import { LevelOrmEntity } from './LevelOrmEntity';

@Injectable()
export class PostgresLevelRepository implements ILevelRepository {
  constructor(
    @InjectRepository(LevelOrmEntity)
    private readonly ormRepository: Repository<LevelOrmEntity>,
  ) {}

  public async findByGameIdOrdered(gameId: GameId): Promise<LevelDefinition[]> {
    const rows = await this.ormRepository.find({
      where: { gameId: gameId.value },
      order: { levelNumber: 'ASC' },
    });
    return rows.map((row) => LevelMapper.toDomain(row));
  }

  public async findByKey(gameId: GameId, levelNumber: number): Promise<LevelDefinition | null> {
    const row = await this.ormRepository.findOne({
      where: { gameId: gameId.value, levelNumber },
    });
    return row ? LevelMapper.toDomain(row) : null;
  }

  public async save(level: LevelDefinition): Promise<void> {
    await this.ormRepository.save(LevelMapper.toPersistence(level));
  }

  public async saveIfNotExists(level: LevelDefinition): Promise<boolean> {
    const orm = LevelMapper.toPersistence(level);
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
  }
}
