import {
  LeaderboardEntry,
  LeaderboardTieBreakerPolicy,
  Score,
} from '../../src/modules/progress/core/domain';
import { UserId, ValidationDomainError } from '../../src/shared/core/domain';

describe('Leaderboard Domain Value Objects & Tie-Breaker Policy (UC-017)', () => {
  it('should_create_valid_leaderboard_entry_when_rank_score_and_username_are_valid', () => {
    // Given
    const userId = UserId.of('00000000-0000-4000-8000-000000000001');
    const achievedAt = new Date('2026-12-01T10:00:00.000Z');

    // When
    const entry = LeaderboardEntry.create({
      rank: 1,
      userId,
      username: '  ana_player  ',
      score: Score.of(1500),
      achievedAt,
    });

    // Then
    expect(entry.rank).toBe(1);
    expect(entry.userId.value).toBe(userId.value);
    expect(entry.username).toBe('ana_player');
    expect(entry.score.value).toBe(1500);
    expect(entry.achievedAt.toISOString()).toBe('2026-12-01T10:00:00.000Z');
  });

  it('should_reject_leaderboard_entry_when_score_is_zero_or_rank_is_invalid', () => {
    // Given
    const userId = UserId.of('00000000-0000-4000-8000-000000000001');
    const achievedAt = new Date('2026-12-01T10:00:00.000Z');

    // When
    const createZeroScore = () =>
      LeaderboardEntry.create({
        rank: 1,
        userId,
        username: 'ana',
        score: Score.zero(),
        achievedAt,
      });
    const createInvalidRank = () =>
      LeaderboardEntry.create({
        rank: 0,
        userId,
        username: 'ana',
        score: Score.of(100),
        achievedAt,
      });

    // Then
    expect(createZeroScore).toThrow(ValidationDomainError);
    expect(createInvalidRank).toThrow(ValidationDomainError);
  });

  it('should_rank_by_score_desc_then_achieved_at_asc_then_user_id_asc_when_breaking_ties', () => {
    // Given
    const carlosId = UserId.of('00000000-0000-4000-8000-000000000003');
    const anaId = UserId.of('00000000-0000-4000-8000-000000000002');
    const luisId = UserId.of('00000000-0000-4000-8000-000000000004');
    const zaraId = UserId.of('00000000-0000-4000-8000-000000000001');

    const candidates = [
      {
        userId: luisId,
        username: 'luis',
        score: Score.of(1000),
        achievedAt: new Date('2026-12-01T12:00:00.000Z'),
      },
      {
        userId: anaId,
        username: 'ana',
        score: Score.of(1000),
        achievedAt: new Date('2026-12-01T10:00:00.000Z'),
      },
      {
        userId: zaraId,
        username: 'zara',
        score: Score.of(1000),
        achievedAt: new Date('2026-12-01T10:00:00.000Z'),
      },
      {
        userId: carlosId,
        username: 'carlos',
        score: Score.of(1500),
        achievedAt: new Date('2026-12-01T14:00:00.000Z'),
      },
    ];

    // When
    const ranked = LeaderboardTieBreakerPolicy.rankCandidates(candidates);

    // Then: Carlos (1500) -> Zara (1000, 10:00, id ...001) -> Ana (1000, 10:00, id ...002) -> Luis (1000, 12:00)
    expect(
      ranked.map((e) => ({ rank: e.rank, username: e.username, score: e.score.value })),
    ).toEqual([
      { rank: 1, username: 'carlos', score: 1500 },
      { rank: 2, username: 'zara', score: 1000 },
      { rank: 3, username: 'ana', score: 1000 },
      { rank: 4, username: 'luis', score: 1000 },
    ]);
  });

  it('should_exclude_zero_score_candidates_when_ranking_leaderboard', () => {
    // Given
    const zeroUser = UserId.of('00000000-0000-4000-8000-000000000001');
    const activeUser = UserId.of('00000000-0000-4000-8000-000000000002');

    // When
    const ranked = LeaderboardTieBreakerPolicy.rankCandidates([
      {
        userId: zeroUser,
        username: 'zero_player',
        score: Score.zero(),
        achievedAt: new Date('2026-12-01T09:00:00.000Z'),
      },
      {
        userId: activeUser,
        username: 'active_player',
        score: Score.of(250),
        achievedAt: new Date('2026-12-01T10:00:00.000Z'),
      },
    ]);

    // Then
    expect(ranked).toHaveLength(1);
    expect(ranked[0].rank).toBe(1);
    expect(ranked[0].username).toBe('active_player');
  });
});
