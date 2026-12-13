import { ApiProperty } from '@nestjs/swagger';
import { USER_ROLES, UserRoleLiteral } from '../../../../../shared/core/domain';

export class AuthenticatedUserDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  public id!: string;

  @ApiProperty({ example: 'ana_player' })
  public username!: string;

  @ApiProperty({ example: 'ana@example.com' })
  public email!: string;

  @ApiProperty({ enum: USER_ROLES, example: 'PLAYER' })
  public role!: UserRoleLiteral;
}

export class AuthSessionResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  public accessToken!: string;

  @ApiProperty({ example: 86400 })
  public expiresInSeconds!: number;

  @ApiProperty({ example: '2026-11-30T12:00:00.000Z' })
  public expiresAt!: string;

  @ApiProperty({ type: AuthenticatedUserDto })
  public user!: AuthenticatedUserDto;
}

export class LogoutResponseDto {
  @ApiProperty({ example: true })
  public loggedOut!: true;

  @ApiProperty({ example: '2026-11-29T12:00:00.000Z' })
  public timestamp!: string;
}
