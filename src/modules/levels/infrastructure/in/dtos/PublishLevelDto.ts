import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, IsNotEmpty, IsObject, IsString, Min } from 'class-validator';
import { DIFFICULTY_VALUES, DifficultyLiteral } from '../../../core/domain';

export class PublishLevelDto {
  @ApiProperty({
    description: 'Game variant identifier (must support levels, e.g. hexa_fit).',
    example: 'hexa_fit',
  })
  @IsString()
  @IsNotEmpty()
  public gameId!: string;

  @ApiProperty({ example: 16, minimum: 1 })
  @IsInt()
  @Min(1)
  public levelNumber!: number;

  @ApiProperty({ enum: DIFFICULTY_VALUES, example: 'MEDIUM' })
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
      parMoves: 2,
    },
  })
  @IsObject()
  public config!: Record<string, unknown>;
}
