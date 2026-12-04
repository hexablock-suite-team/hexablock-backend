import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'player_progress' })
export class PlayerProgressOrmEntity {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  public userId!: string;

  @PrimaryColumn({ name: 'game_id', type: 'varchar', length: 32 })
  public gameId!: string;

  @Column({ name: 'best_score', type: 'int', default: 0 })
  public bestScore!: number;

  @Column({ name: 'achieved_at', type: 'timestamptz', nullable: true })
  public achievedAt!: Date | null;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  public updatedAt!: Date;
}
