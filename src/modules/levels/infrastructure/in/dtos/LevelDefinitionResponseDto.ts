import { ApiProperty } from '@nestjs/swagger';
import { ACTIVE_GAME_IDS, ActiveGameIdLiteral } from '../../../../../shared/core/domain';
import { DIFFICULTY_VALUES, DifficultyLiteral } from '../../../core/domain';
import { hexaFitConfigExample, LEVEL_CONFIG_DESCRIPTION } from './HexaFitConfigApiDoc';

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
    description: LEVEL_CONFIG_DESCRIPTION,
    example: hexaFitConfigExample(2, 30),
  })
  public config!: Record<string, unknown>;
}
