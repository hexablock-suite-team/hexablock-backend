import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class ListLevelsQueryDto {
  @ApiProperty({
    description: 'Game variant identifier (must be a level-based variant such as hexa_fit).',
    example: 'hexa_fit',
  })
  @IsString()
  @IsNotEmpty()
  public gameId!: string;
}
