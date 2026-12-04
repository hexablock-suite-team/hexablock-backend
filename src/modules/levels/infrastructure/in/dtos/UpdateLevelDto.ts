import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsObject } from 'class-validator';
import { DIFFICULTY_VALUES, DifficultyLiteral } from '../../../core/domain';

export class UpdateLevelDto {
  @ApiProperty({ enum: DIFFICULTY_VALUES, example: 'HARD' })
  @IsIn(DIFFICULTY_VALUES)
  public difficulty!: DifficultyLiteral;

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
      parMoves: 3,
    },
  })
  @IsObject()
  public config!: Record<string, unknown>;
}
