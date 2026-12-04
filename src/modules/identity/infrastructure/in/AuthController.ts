import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { InvalidOrExpiredSessionError } from '../../../../shared/core/domain';
import { CurrentUser, ErrorEnvelopeDto, JwtAuthGuard } from '../../../../shared/infrastructure/in';
import { IUseCase } from '../../../../shared/ports/in';
import { TokenPayload } from '../../../../shared/ports/out';
import {
  AuthSessionResult,
  LOGIN_USER_USE_CASE,
  LoginUserInput,
  LOGOUT_USER_USE_CASE,
  LogoutUserInput,
  LogoutUserResult,
  REGISTER_USER_USE_CASE,
  RegisterUserInput,
} from '../../ports/in';
import {
  AuthenticatedUserDto,
  AuthSessionResponseDto,
  LogoutResponseDto,
} from './dtos/AuthResponseDto';
import { LoginRequestDto } from './dtos/LoginRequestDto';
import { RegisterRequestDto } from './dtos/RegisterRequestDto';

function envPositiveInt(key: string, fallback: number): number {
  const parsed = Number(process.env[key]);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

@ApiTags('auth')
@Controller('v1/auth')
export class AuthController {
  constructor(
    @Inject(REGISTER_USER_USE_CASE)
    private readonly registerUser: IUseCase<RegisterUserInput, AuthSessionResult>,
    @Inject(LOGIN_USER_USE_CASE)
    private readonly loginUser: IUseCase<LoginUserInput, AuthSessionResult>,
    @Inject(LOGOUT_USER_USE_CASE)
    private readonly logoutUser: IUseCase<LogoutUserInput, LogoutUserResult>,
  ) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({
    default: {
      limit: () => envPositiveInt('THROTTLE_AUTH_LIMIT', 10),
      ttl: () => envPositiveInt('THROTTLE_TTL_MS', 60000),
    },
  })
  @ApiOperation({ summary: 'Register a new PLAYER account and issue a JWT (`UC-012`, `RF-010`)' })
  @ApiCreatedResponse({ type: AuthSessionResponseDto })
  @ApiBadRequestResponse({ type: ErrorEnvelopeDto, description: 'Invalid input payload.' })
  @ApiConflictResponse({ type: ErrorEnvelopeDto, description: 'Email or username already exists.' })
  @ApiTooManyRequestsResponse({ type: ErrorEnvelopeDto })
  public async register(@Body() dto: RegisterRequestDto): Promise<AuthSessionResponseDto> {
    return this.registerUser.execute({
      username: dto.username,
      email: dto.email,
      password: dto.password,
    });
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({
    default: {
      limit: () => envPositiveInt('THROTTLE_AUTH_LIMIT', 15),
      ttl: () => envPositiveInt('THROTTLE_TTL_MS', 60000),
    },
  })
  @ApiOperation({
    summary: 'Authenticate by email or username and issue a JWT (`UC-013`, `RF-010`)',
  })
  @ApiOkResponse({ type: AuthSessionResponseDto })
  @ApiBadRequestResponse({ type: ErrorEnvelopeDto })
  @ApiUnauthorizedResponse({ type: ErrorEnvelopeDto, description: 'Invalid credentials.' })
  @ApiTooManyRequestsResponse({ type: ErrorEnvelopeDto })
  public async login(@Body() dto: LoginRequestDto): Promise<AuthSessionResponseDto> {
    return this.loginUser.execute({
      identifier: dto.identifier,
      password: dto.password,
    });
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Acknowledge stateless session logout (`UC-014`)' })
  @ApiOkResponse({ type: LogoutResponseDto })
  @ApiUnauthorizedResponse({
    type: ErrorEnvelopeDto,
    description: 'Missing, invalid, or expired JWT (`UC-014` A2).',
  })
  public async logout(@CurrentUser() user?: TokenPayload): Promise<LogoutResponseDto> {
    return this.logoutUser.execute({ userId: user?.sub });
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Return the currently authenticated user profile from verified JWT' })
  @ApiOkResponse({ type: AuthenticatedUserDto })
  @ApiUnauthorizedResponse({
    type: ErrorEnvelopeDto,
    description: 'Missing, invalid, or expired JWT (`UC-014` A2).',
  })
  public getMe(@CurrentUser() user?: TokenPayload): AuthenticatedUserDto {
    if (!user) {
      throw new InvalidOrExpiredSessionError();
    }
    return {
      id: user.sub,
      username: user.username,
      email: user.email,
      role: user.role,
    };
  }
}
