import { Controller, Get, HttpCode, HttpStatus, Inject, Query, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  CurrentUser,
  ErrorEnvelopeDto,
  OptionalJwtAuthGuard,
} from '../../../../shared/infrastructure/in';
import { IUseCase } from '../../../../shared/ports/in';
import { TokenPayload } from '../../../../shared/ports/out';
import {
  GET_LEADERBOARD_USE_CASE,
  GetLeaderboardQuery,
  GetLeaderboardResult,
} from '../../ports/in';
import { GetLeaderboardQueryDto } from './dtos/GetLeaderboardQueryDto';
import { GetLeaderboardResponseDto } from './dtos/LeaderboardResponseDto';

@ApiTags('leaderboard')
@ApiBearerAuth()
@UseGuards(OptionalJwtAuthGuard)
@Controller('v1/leaderboard')
export class LeaderboardController {
  constructor(
    @Inject(GET_LEADERBOARD_USE_CASE)
    private readonly getLeaderboard: IUseCase<GetLeaderboardQuery, GetLeaderboardResult>,
  ) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Query global or per-level leaderboard rankings (`UC-017`, `RF-012`). Guests receive 200 with `currentPlayer: null`; authenticated callers receive their standing.',
  })
  @ApiOkResponse({ type: GetLeaderboardResponseDto })
  @ApiBadRequestResponse({
    type: ErrorEnvelopeDto,
    description:
      'Missing/unsupported gameId, invalid pagination, or levelNumber on ENDLESS variant.',
  })
  @ApiUnauthorizedResponse({
    type: ErrorEnvelopeDto,
    description:
      'Returned when an Authorization Bearer token is provided but malformed, invalid, or expired.',
  })
  public async getRankings(
    @Query() query: GetLeaderboardQueryDto,
    @CurrentUser() user?: TokenPayload,
  ): Promise<GetLeaderboardResponseDto> {
    return this.getLeaderboard.execute({
      callerUserId: user?.sub ?? null,
      gameId: query.gameId,
      levelNumber: query.levelNumber,
      limit: query.limit,
      offset: query.offset,
    });
  }
}
