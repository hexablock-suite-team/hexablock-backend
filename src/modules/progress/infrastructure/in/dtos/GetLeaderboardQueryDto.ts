import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, Max, Min } from 'class-validator';
import { ACTIVE_GAME_IDS } from '../../../../../shared/core/domain';

export class GetLeaderboardQueryDto {
  @ApiProperty({ enum: ACTIVE_GAME_IDS, example: 'hexa_lines' })
  @IsString()
  @IsNotEmpty()
  public gameId!: string;

  @ApiPropertyOptional({
    example: 1,
    description: 'Optional level number (>= 1) for LEVEL_BASED variants (e.g. hexa_fit).',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  public levelNumber?: number;

  @ApiPropertyOptional({ default: 50, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  public limit?: number;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  public offset?: number;
}
