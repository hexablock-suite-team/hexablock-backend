import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'player_level_records' })
export class PlayerLevelRecordOrmEntity {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  public userId!: string;

  @PrimaryColumn({ name: 'game_id', type: 'varchar', length: 32 })
  public gameId!: string;

  @PrimaryColumn({ name: 'level_number', type: 'int' })
  public levelNumber!: number;

  @Column({ name: 'stars', type: 'smallint' })
  public stars!: number;

  @Column({ name: 'best_score', type: 'int', default: 0 })
  public bestScore!: number;

  @Column({ name: 'fewest_moves', type: 'int', nullable: true })
  public fewestMoves!: number | null;

  @Column({ name: 'shortest_time_ms', type: 'int', nullable: true })
  public shortestTimeMs!: number | null;

  @Column({ name: 'achieved_at', type: 'timestamptz', nullable: true })
  public achievedAt!: Date | null;
}
