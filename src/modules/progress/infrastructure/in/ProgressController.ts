import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ACTIVE_GAME_IDS, InvalidOrExpiredSessionError } from '../../../../shared/core/domain';
import { CurrentUser, ErrorEnvelopeDto, JwtAuthGuard } from '../../../../shared/infrastructure/in';
import { IUseCase } from '../../../../shared/ports/in';
import { TokenPayload } from '../../../../shared/ports/out';
import {
  GET_PLAYER_PROGRESS_USE_CASE,
  GetPlayerProgressQuery,
  GetPlayerProgressResult,
  PlayerProgressResult,
  SYNC_PROGRESS_USE_CASE,
  SyncProgressCommand,
} from '../../ports/in';
import {
  GetPlayerProgressResponseDto,
  PlayerProgressResponseDto,
} from './dtos/ProgressResponseDto';
import { SyncProgressRequestDto } from './dtos/SyncProgressRequestDto';

@ApiTags('progress')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('v1/progress')
export class ProgressController {
  constructor(
    @Inject(SYNC_PROGRESS_USE_CASE)
    private readonly syncProgress: IUseCase<SyncProgressCommand, PlayerProgressResult>,
    @Inject(GET_PLAYER_PROGRESS_USE_CASE)
    private readonly getPlayerProgress: IUseCase<GetPlayerProgressQuery, GetPlayerProgressResult>,
  ) {}

  @Put(':gameId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Synchronize monotonic player progress for a variant (`UC-016`, `RF-011`)',
  })
  @ApiParam({ name: 'gameId', enum: ACTIVE_GAME_IDS, example: 'hexa_lines' })
  @ApiOkResponse({ type: PlayerProgressResponseDto })
  @ApiBadRequestResponse({
    type: ErrorEnvelopeDto,
    description: 'Unsupported gameId or invalid variant operation.',
  })
  @ApiUnauthorizedResponse({ type: ErrorEnvelopeDto })
  public async sync(
    @Param('gameId') gameId: string,
    @Body() dto: SyncProgressRequestDto,
    @CurrentUser() user?: TokenPayload,
  ): Promise<PlayerProgressResponseDto> {
    if (!user) {
      throw new InvalidOrExpiredSessionError();
    }
    return this.syncProgress.execute({
      userId: user.sub,
      gameId,
      bestScore: dto.bestScore,
      levelRecords: dto.levelRecords,
    });
  }

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Hydrate player progress for one or all active variants (`UC-016`, `RF-011`)',
  })
  @ApiQuery({ name: 'gameId', required: false, enum: ACTIVE_GAME_IDS })
  @ApiOkResponse({ type: GetPlayerProgressResponseDto })
  @ApiBadRequestResponse({ type: ErrorEnvelopeDto, description: 'Unsupported gameId.' })
  @ApiUnauthorizedResponse({ type: ErrorEnvelopeDto })
  public async getProgress(
    @Query('gameId') gameId?: string,
    @CurrentUser() user?: TokenPayload,
  ): Promise<GetPlayerProgressResponseDto> {
    if (!user) {
      throw new InvalidOrExpiredSessionError();
    }
    return this.getPlayerProgress.execute({
      userId: user.sub,
      gameId,
    });
  }
}
