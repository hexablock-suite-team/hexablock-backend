import { ApiProperty } from '@nestjs/swagger';
import { ACTIVE_GAME_IDS, ActiveGameIdLiteral } from '../../../../../shared/core/domain';
import { DIFFICULTY_VALUES, DifficultyLiteral } from '../../../core/domain';

export class LevelDefinitionResponseDto {
  @ApiProperty({ enum: ACTIVE_GAME_IDS, example: 'hexa_fit' })
  public gameId!: ActiveGameIdLiteral;

  @ApiProperty({ example: 1, minimum: 1 })
  public levelNumber!: number;

  @ApiProperty({ enum: DIFFICULTY_VALUES, example: 'EASY' })
  public difficulty!: DifficultyLiteral;

  @ApiProperty({ example: 1, minimum: 1 })
  public version!: number;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    example: {
      figure: {
        cells: [
          { q: 0, r: 0 },
          { q: 1, r: 0 },
          { q: 0, r: 1 },
        ],
      },
      pieces: [
        {
          pieceId: 'p1',
          cells: [
            { q: 0, r: 0 },
            { q: 1, r: 0 },
          ],
        },
        {
          pieceId: 'p2',
          cells: [{ q: 0, r: 1 }],
        },
      ],
      parMoves: 2,
    },
  })
  public config!: Record<string, unknown>;
}
