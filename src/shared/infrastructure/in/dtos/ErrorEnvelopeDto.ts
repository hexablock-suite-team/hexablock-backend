import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ErrorEnvelopeDto {
  @ApiProperty({ example: 400 })
  public statusCode!: number;

  @ApiProperty({ example: 'VALIDATION_ERROR' })
  public code!: string;

  @ApiProperty({ example: 'Validation failed' })
  public message!: string;

  @ApiPropertyOptional({
    type: [String],
    example: ['password must be longer than or equal to 8 characters'],
  })
  public details?: string[];

  @ApiProperty({ example: '2026-11-29T12:00:00.000Z' })
  public timestamp!: string;

  @ApiProperty({ example: '/api/v1/auth/register' })
  public path!: string;
}
