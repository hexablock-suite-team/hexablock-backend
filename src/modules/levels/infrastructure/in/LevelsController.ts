import { Controller, Get, Headers, HttpStatus, Inject, Query, Res } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Response } from 'express';
import { ErrorEnvelopeDto } from '../../../../shared/infrastructure/in';
import { IListLevelsUseCase, LIST_LEVELS_USE_CASE } from '../../ports/in';
import { LevelDefinitionResponseDto } from './dtos/LevelDefinitionResponseDto';
import { ListLevelsQueryDto } from './dtos/ListLevelsQueryDto';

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
}
