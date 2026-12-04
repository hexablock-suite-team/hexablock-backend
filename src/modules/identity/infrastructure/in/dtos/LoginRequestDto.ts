import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class LoginRequestDto {
  @ApiProperty({
    example: 'ana@example.com',
    description: 'Email address or username (`UC-013`).',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(254)
  public identifier!: string;

  @ApiProperty({
    example: 'StrongPass123!',
    description: 'Account password.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  public password!: string;
}
