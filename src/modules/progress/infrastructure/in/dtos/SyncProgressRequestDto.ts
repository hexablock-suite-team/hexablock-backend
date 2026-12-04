import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsInt, IsOptional, Max, Min, ValidateNested } from 'class-validator';

export class LevelRecordSyncDto {
  @ApiProperty({ example: 1, minimum: 1 })
  @IsInt()
  @Min(1)
  public levelNumber!: number;

  @ApiProperty({ example: 3, minimum: 1, maximum: 3 })
  @IsInt()
  @Min(1)
  @Max(3)
  public stars!: number;

  @ApiProperty({ example: 450, minimum: 0 })
  @IsInt()
  @Min(0)
  public bestScore!: number;

  @ApiPropertyOptional({ example: 8, minimum: 1, nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  public fewestMoves?: number | null;

  @ApiPropertyOptional({ example: 12500, minimum: 0, nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  public shortestTimeMs?: number | null;
}

export class SyncProgressRequestDto {
  @ApiPropertyOptional({
    example: 1200,
    minimum: 0,
    description: 'Required for ENDLESS variants; optional/derived for LEVEL_BASED variants.',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  public bestScore?: number;

  @ApiPropertyOptional({
    type: [LevelRecordSyncDto],
    description: 'Per-level records for LEVEL_BASED variants; rejected if non-empty on ENDLESS.',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LevelRecordSyncDto)
  public levelRecords?: LevelRecordSyncDto[];
}
