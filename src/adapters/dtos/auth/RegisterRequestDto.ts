import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class RegisterRequestDto {
  @ApiProperty({
    example: 'ana_player',
    minLength: 3,
    maxLength: 32,
    description: 'Unique username (letters, numbers, underscores, dots, hyphens).',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(32)
  @Matches(/^[a-zA-Z0-9_.-]+$/, {
    message: 'username must contain only letters, numbers, underscores, dots, or hyphens',
  })
  public username!: string;

  @ApiProperty({
    example: 'ana@example.com',
    description: 'Unique email address (stored normalized in lowercase).',
  })
  @IsString()
  @IsNotEmpty()
  @IsEmail()
  @MaxLength(254)
  public email!: string;

  @ApiProperty({
    example: 'StrongPass123!',
    minLength: 8,
    maxLength: 128,
    description: 'Account password (minimum 8 characters).',
  })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  public password!: string;
}
