import {
  DuplicateLevelIdError,
  DuplicateLevelNumberError,
  ForbiddenRoleError,
  InvalidLevelAreaError,
  LevelNotFoundError,
  UnsupportedVariantOperationError,
} from '../../src/shared/core/domain';
import { ManageLevelsTestingApi } from '../_support/api/ManageLevelsTestingApi';

const VALID_CONFIG = {
  figure: {
    cells: [
      { q: 0, r: 0 },
      { q: 1, r: 0 },
      { q: 0, r: 1 },
    ],
  },
  pieces: [
    {
      pieceId: 'p1',
      cells: [
        { q: 0, r: 0 },
        { q: 1, r: 0 },
      ],
    },
    {
      pieceId: 'p2',
      cells: [{ q: 0, r: 1 }],
    },
  ],
  parMoves: 2,
};

function configWithLevelId(levelId: string) {
  return { ...VALID_CONFIG, parSeconds: 35, levelId };
}

const MISMATCHED_AREA_CONFIG = {
  figure: {
    cells: [
      { q: 0, r: 0 },
      { q: 1, r: 0 },
      { q: 0, r: 1 },
    ],
  },
  pieces: [
    {
      pieceId: 'p1',
      cells: [{ q: 0, r: 0 }],
    },
  ],
  parMoves: 1,
};

describe('ManageLevelsUseCases — Living Specification (UC-019 Write)', () => {
  it('should_publish_level_at_version_one_and_record_audit_when_actor_is_admin', async () => {
    // Given
    const api = new ManageLevelsTestingApi();

    // When
    await api.whenPublishingLevel({
      actorUserId: 'admin-1',
      actorRole: 'ADMIN',
      gameId: 'hexa_fit',
      levelNumber: 20,
      difficulty: 'MEDIUM',
      config: VALID_CONFIG,
    });

    // Then
    api.thenLastResultShouldMatch({
      gameId: 'hexa_fit',
      levelNumber: 20,
      difficulty: 'MEDIUM',
      version: 1,
      config: VALID_CONFIG,
    });
    await api.thenStoredLevelShouldHaveVersion('hexa_fit', 20, 1);
    api.thenAuditShouldHaveRecorded({ action: 'PublishLevelUseCase', outcome: 'SUCCESS' });
  });

  it('should_reject_publish_with_forbidden_role_and_audit_failure_when_actor_is_player', async () => {
    // Given
    const api = new ManageLevelsTestingApi();

    // When
    await api.whenPublishingLevel({
      actorUserId: 'player-1',
      actorRole: 'PLAYER',
      gameId: 'hexa_fit',
      levelNumber: 20,
      difficulty: 'EASY',
      config: VALID_CONFIG,
    });

    // Then
    api.thenShouldHaveFailedWith(ForbiddenRoleError);
    api.thenAuditShouldHaveRecorded({
      action: 'PublishLevelUseCase',
      outcome: 'FAILURE',
      errorCode: 'FORBIDDEN_ROLE',
    });
  });

  it('should_reject_publish_with_unsupported_variant_operation_when_game_is_endless', async () => {
    // Given
    const api = new ManageLevelsTestingApi();

    // When
    await api.whenPublishingLevel({
      actorUserId: 'admin-1',
      actorRole: 'ADMIN',
      gameId: 'hexa_lines',
      levelNumber: 1,
      difficulty: 'EASY',
      config: VALID_CONFIG,
    });

    // Then
    api.thenShouldHaveFailedWith(UnsupportedVariantOperationError);
  });

  it('should_reject_publish_with_invalid_level_area_when_piece_area_differs_from_figure', async () => {
    // Given
    const api = new ManageLevelsTestingApi();

    // When
    await api.whenPublishingLevel({
      actorUserId: 'admin-1',
      actorRole: 'ADMIN',
      gameId: 'hexa_fit',
      levelNumber: 20,
      difficulty: 'EASY',
      config: MISMATCHED_AREA_CONFIG,
    });

    // Then
    api.thenShouldHaveFailedWith(InvalidLevelAreaError);
  });

  it('should_reject_publish_with_duplicate_level_number_when_level_already_exists', async () => {
    // Given
    const api = new ManageLevelsTestingApi();
    await api.givenSeededLevel({ levelNumber: 5, version: 1 });

    // When
    await api.whenPublishingLevel({
      actorUserId: 'admin-1',
      actorRole: 'ADMIN',
      gameId: 'hexa_fit',
      levelNumber: 5,
      difficulty: 'HARD',
      config: VALID_CONFIG,
    });

    // Then
    api.thenShouldHaveFailedWith(DuplicateLevelNumberError);
  });

  it('should_update_level_and_increment_version_and_record_audit_when_actor_is_admin', async () => {
    // Given
    const api = new ManageLevelsTestingApi();
    await api.givenSeededLevel({ levelNumber: 3, difficulty: 'EASY', version: 2 });
    const updatedConfig = { ...VALID_CONFIG, parMoves: 4 };

    // When
    await api.whenUpdatingLevel({
      actorUserId: 'admin-1',
      actorRole: 'ADMIN',
      gameId: 'hexa_fit',
      levelNumber: 3,
      difficulty: 'HARD',
      config: updatedConfig,
    });

    // Then
    api.thenLastResultShouldMatch({
      gameId: 'hexa_fit',
      levelNumber: 3,
      difficulty: 'HARD',
      version: 3,
      config: updatedConfig,
    });
    await api.thenStoredLevelShouldHaveVersion('hexa_fit', 3, 3);
    api.thenAuditShouldHaveRecorded({ action: 'UpdateLevelUseCase', outcome: 'SUCCESS' });
  });

  it('should_reject_update_with_forbidden_role_when_actor_is_player', async () => {
    // Given
    const api = new ManageLevelsTestingApi();
    await api.givenSeededLevel({ levelNumber: 3, version: 1 });

    // When
    await api.whenUpdatingLevel({
      actorUserId: 'player-1',
      actorRole: 'PLAYER',
      gameId: 'hexa_fit',
      levelNumber: 3,
      difficulty: 'HARD',
      config: VALID_CONFIG,
    });

    // Then
    api.thenShouldHaveFailedWith(ForbiddenRoleError);
    api.thenAuditShouldHaveRecorded({
      action: 'UpdateLevelUseCase',
      outcome: 'FAILURE',
      errorCode: 'FORBIDDEN_ROLE',
    });
  });

  it('should_reject_update_with_level_not_found_when_level_does_not_exist', async () => {
    // Given
    const api = new ManageLevelsTestingApi();

    // When
    await api.whenUpdatingLevel({
      actorUserId: 'admin-1',
      actorRole: 'ADMIN',
      gameId: 'hexa_fit',
      levelNumber: 99,
      difficulty: 'HARD',
      config: VALID_CONFIG,
    });

    // Then
    api.thenShouldHaveFailedWith(LevelNotFoundError);
  });

  it('should_reject_update_with_invalid_level_area_when_updated_config_mismatches_area', async () => {
    // Given
    const api = new ManageLevelsTestingApi();
    await api.givenSeededLevel({ levelNumber: 3, version: 1 });

    // When
    await api.whenUpdatingLevel({
      actorUserId: 'admin-1',
      actorRole: 'ADMIN',
      gameId: 'hexa_fit',
      levelNumber: 3,
      difficulty: 'HARD',
      config: MISMATCHED_AREA_CONFIG,
    });

    // Then
    api.thenShouldHaveFailedWith(InvalidLevelAreaError);
  });

  it('should_reject_publish_with_duplicate_level_id_and_audit_failure_when_another_level_uses_it', async () => {
    // Given
    const api = new ManageLevelsTestingApi();
    await api.givenSeededLevel({ levelNumber: 1, config: configWithLevelId('hexa_fit_01') });

    // When
    await api.whenPublishingLevel({
      actorUserId: 'admin-1',
      actorRole: 'ADMIN',
      gameId: 'hexa_fit',
      levelNumber: 16,
      difficulty: 'HARD',
      config: configWithLevelId('hexa_fit_01'),
    });

    // Then
    api.thenShouldHaveFailedWith(DuplicateLevelIdError);
    api.thenAuditShouldHaveRecorded({
      action: 'PublishLevelUseCase',
      outcome: 'FAILURE',
      errorCode: 'DUPLICATE_LEVEL_ID',
    });
    await api.thenLevelShouldNotExist('hexa_fit', 16);
  });

  it('should_reject_update_with_duplicate_level_id_when_it_takes_another_levels_level_id', async () => {
    // Given
    const api = new ManageLevelsTestingApi();
    await api.givenSeededLevel({ levelNumber: 1, config: configWithLevelId('hexa_fit_01') });
    await api.givenSeededLevel({ levelNumber: 2, config: configWithLevelId('hexa_fit_02') });

    // When
    await api.whenUpdatingLevel({
      actorUserId: 'admin-1',
      actorRole: 'ADMIN',
      gameId: 'hexa_fit',
      levelNumber: 2,
      difficulty: 'EASY',
      config: configWithLevelId('hexa_fit_01'),
    });

    // Then
    api.thenShouldHaveFailedWith(DuplicateLevelIdError);
    await api.thenStoredLevelShouldHaveVersion('hexa_fit', 2, 1);
  });

  it('should_update_level_when_it_keeps_its_own_level_id', async () => {
    // Given
    const api = new ManageLevelsTestingApi();
    await api.givenSeededLevel({ levelNumber: 1, config: configWithLevelId('hexa_fit_01') });

    // When
    await api.whenUpdatingLevel({
      actorUserId: 'admin-1',
      actorRole: 'ADMIN',
      gameId: 'hexa_fit',
      levelNumber: 1,
      difficulty: 'MEDIUM',
      config: { ...configWithLevelId('hexa_fit_01'), parSeconds: 40 },
    });

    // Then
    api.thenLastResultShouldMatch({
      levelNumber: 1,
      version: 2,
      config: { ...configWithLevelId('hexa_fit_01'), parSeconds: 40 },
    });
  });
});
