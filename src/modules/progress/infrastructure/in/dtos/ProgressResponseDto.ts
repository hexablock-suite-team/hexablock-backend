import { ApiProperty } from '@nestjs/swagger';
import { ACTIVE_GAME_IDS, ActiveGameIdLiteral } from '../../../../../shared/core/domain';

export class LevelRecordResponseDto {
  @ApiProperty({ example: 1 })
  public levelNumber!: number;

  @ApiProperty({ example: 3 })
  public stars!: number;

  @ApiProperty({ example: 450 })
  public bestScore!: number;

  @ApiProperty({ example: 8, nullable: true })
  public fewestMoves!: number | null;

  @ApiProperty({ example: 12500, nullable: true })
  public shortestTimeMs!: number | null;

  @ApiProperty({ example: '2026-11-29T12:00:00.000Z', nullable: true })
  public achievedAt!: string | null;
}

export class PlayerProgressResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  public userId!: string;

  @ApiProperty({ enum: ACTIVE_GAME_IDS, example: 'hexa_lines' })
  public gameId!: ActiveGameIdLiteral;

  @ApiProperty({ example: 1200 })
  public bestScore!: number;

  @ApiProperty({ example: '2026-11-29T12:00:00.000Z', nullable: true })
  public achievedAt!: string | null;

  @ApiProperty({ example: '2026-11-29T12:00:00.000Z', nullable: true })
  public updatedAt!: string | null;

  @ApiProperty({ type: [LevelRecordResponseDto] })
  public levelRecords!: readonly LevelRecordResponseDto[];
}

export class GetPlayerProgressResponseDto {
  @ApiProperty({ type: [PlayerProgressResponseDto] })
  public items!: readonly PlayerProgressResponseDto[];
}
