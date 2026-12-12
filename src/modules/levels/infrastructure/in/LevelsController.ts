import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Response } from 'express';
import {
  CurrentUser,
  ErrorEnvelopeDto,
  JwtAuthGuard,
  Roles,
  RolesGuard,
} from '../../../../shared/infrastructure/in';
import { TokenPayload } from '../../../../shared/ports/out';
import {
  IListLevelsUseCase,
  IPublishLevelUseCase,
  IUpdateLevelUseCase,
  LIST_LEVELS_USE_CASE,
  PUBLISH_LEVEL_USE_CASE,
  UPDATE_LEVEL_USE_CASE,
} from '../../ports/in';
import { LevelDefinitionResponseDto } from './dtos/LevelDefinitionResponseDto';
import { ListLevelsQueryDto } from './dtos/ListLevelsQueryDto';
import { PublishLevelDto } from './dtos/PublishLevelDto';
import { UpdateLevelDto } from './dtos/UpdateLevelDto';

function matchesIfNoneMatch(headerValue: string | undefined, etag: string): boolean {
  if (!headerValue) {
    return false;
  }
  const trimmed = headerValue.trim();
  if (trimmed === '*') {
    return true;
  }
  const strongEtag = etag.replace(/^W\//, '');
  const candidates = trimmed.split(',').map((part) => part.trim());
  return candidates.includes(etag) || candidates.includes(strongEtag);
}

@ApiTags('levels')
@Controller('v1/levels')
export class LevelsController {
  constructor(
    @Inject(LIST_LEVELS_USE_CASE)
    private readonly listLevelsUseCase: IListLevelsUseCase,
    @Inject(PUBLISH_LEVEL_USE_CASE)
    private readonly publishLevelUseCase: IPublishLevelUseCase,
    @Inject(UPDATE_LEVEL_USE_CASE)
    private readonly updateLevelUseCase: IUpdateLevelUseCase,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'List active level definitions for a level-based game variant (public, ETag-cached)',
  })
  @ApiHeader({
    name: 'If-None-Match',
    required: false,
    description: 'Weak ETag from a previous response; returns 304 Not Modified when unchanged.',
  })
  @ApiOkResponse({ type: [LevelDefinitionResponseDto] })
  @ApiBadRequestResponse({ type: ErrorEnvelopeDto })
  public async listLevels(
    @Query() query: ListLevelsQueryDto,
    @Headers('if-none-match') ifNoneMatch: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const result = await this.listLevelsUseCase.execute({ gameId: query.gameId });
    res.setHeader('ETag', result.etag);

    if (matchesIfNoneMatch(ifNoneMatch, result.etag)) {
      res.status(HttpStatus.NOT_MODIFIED).send();
      return;
    }

    res.status(HttpStatus.OK).json(result.levels);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Publish a new level definition at version 1 (ADMIN only)',
  })
  @ApiCreatedResponse({ type: LevelDefinitionResponseDto })
  @ApiBadRequestResponse({ type: ErrorEnvelopeDto })
  @ApiUnauthorizedResponse({ type: ErrorEnvelopeDto })
  @ApiForbiddenResponse({ type: ErrorEnvelopeDto })
  @ApiConflictResponse({
    type: ErrorEnvelopeDto,
    description:
      'DUPLICATE_LEVEL_NUMBER when the levelNumber already exists for the variant, or DUPLICATE_LEVEL_ID when config.levelId is used by another level of the variant.',
  })
  public async publishLevel(
    @CurrentUser() actor: TokenPayload,
    @Body() dto: PublishLevelDto,
  ): Promise<LevelDefinitionResponseDto> {
    return this.publishLevelUseCase.execute({
      actorUserId: actor.sub,
      actorRole: actor.role,
      gameId: dto.gameId,
      levelNumber: dto.levelNumber,
      difficulty: dto.difficulty,
      config: dto.config,
    });
  }

  @Put(':gameId/:levelNumber')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Update an existing level definition and increment version (ADMIN only)',
  })
  @ApiOkResponse({ type: LevelDefinitionResponseDto })
  @ApiBadRequestResponse({ type: ErrorEnvelopeDto })
  @ApiUnauthorizedResponse({ type: ErrorEnvelopeDto })
  @ApiForbiddenResponse({ type: ErrorEnvelopeDto })
  @ApiNotFoundResponse({ type: ErrorEnvelopeDto })
  @ApiConflictResponse({
    type: ErrorEnvelopeDto,
    description: 'DUPLICATE_LEVEL_ID when config.levelId is used by another level of the variant.',
  })
  public async updateLevel(
    @CurrentUser() actor: TokenPayload,
    @Param('gameId') gameId: string,
    @Param('levelNumber', ParseIntPipe) levelNumber: number,
    @Body() dto: UpdateLevelDto,
  ): Promise<LevelDefinitionResponseDto> {
    return this.updateLevelUseCase.execute({
      actorUserId: actor.sub,
      actorRole: actor.role,
      gameId,
      levelNumber,
      difficulty: dto.difficulty,
      config: dto.config,
    });
  }
}
