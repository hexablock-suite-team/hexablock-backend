import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsObject } from 'class-validator';
import { DIFFICULTY_VALUES, DifficultyLiteral } from '../../../core/domain';
import { hexaFitConfigExample, LEVEL_CONFIG_DESCRIPTION } from './HexaFitConfigApiDoc';

export class UpdateLevelDto {
  @ApiProperty({ enum: DIFFICULTY_VALUES, example: 'HARD' })
  @IsIn(DIFFICULTY_VALUES)
  public difficulty!: DifficultyLiteral;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: LEVEL_CONFIG_DESCRIPTION,
    example: hexaFitConfigExample(3, 45),
  })
  @IsObject()
  public config!: Record<string, unknown>;
}
