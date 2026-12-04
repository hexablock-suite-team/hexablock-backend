import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('levels')
export class LevelOrmEntity {
  @PrimaryColumn({ name: 'game_id', type: 'varchar', length: 32 })
  public gameId!: string;

  @PrimaryColumn({ name: 'level_number', type: 'integer' })
  public levelNumber!: number;

  @Column({ name: 'difficulty', type: 'varchar', length: 16 })
  public difficulty!: string;

  @Column({ name: 'version', type: 'integer' })
  public version!: number;

  @Column({ name: 'config', type: 'jsonb' })
  public config!: Record<string, unknown>;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  public updatedAt!: Date;
}
