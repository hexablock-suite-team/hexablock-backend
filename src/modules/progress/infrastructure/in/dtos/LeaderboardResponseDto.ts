import { ApiProperty } from '@nestjs/swagger';
import { ACTIVE_GAME_IDS, ActiveGameIdLiteral } from '../../../../../shared/core/domain';

export class LeaderboardEntryResponseDto {
  @ApiProperty({ example: 1 })
  public rank!: number;

  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  public userId!: string;

  @ApiProperty({ example: 'ana_player' })
  public username!: string;

  @ApiProperty({ example: 1500 })
  public score!: number;

  @ApiProperty({ example: '2026-12-01T10:00:00.000Z' })
  public achievedAt!: string;
}

export class GetLeaderboardResponseDto {
  @ApiProperty({ enum: ACTIVE_GAME_IDS, example: 'hexa_lines' })
  public gameId!: ActiveGameIdLiteral;

  @ApiProperty({ example: null, nullable: true })
  public levelNumber!: number | null;

  @ApiProperty({ example: 42 })
  public totalEntries!: number;

  @ApiProperty({ type: [LeaderboardEntryResponseDto] })
  public entries!: readonly LeaderboardEntryResponseDto[];

  @ApiProperty({ type: LeaderboardEntryResponseDto, nullable: true })
  public currentPlayer!: LeaderboardEntryResponseDto | null;
}
