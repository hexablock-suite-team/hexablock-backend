import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, IsNotEmpty, IsObject, IsString, Min } from 'class-validator';
import { DIFFICULTY_VALUES, DifficultyLiteral } from '../../../core/domain';
import { hexaFitConfigExample, LEVEL_CONFIG_DESCRIPTION } from './HexaFitConfigApiDoc';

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
    description: LEVEL_CONFIG_DESCRIPTION,
    example: hexaFitConfigExample(2, 30),
  })
  @IsObject()
  public config!: Record<string, unknown>;
}
