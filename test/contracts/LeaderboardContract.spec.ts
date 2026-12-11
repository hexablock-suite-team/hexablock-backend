import * as fs from 'fs';
import * as path from 'path';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/main';
import { CLOCK_PORT } from '../../src/shared/ports/out';
import { FixedClock } from '../_support/fakes/FixedClock';
import { truncatePublicTables } from '../_support/truncate-tables';

interface LeaderboardContractFixture {
  endpoints: {
    getGlobalLeaderboard: {
      path: string;
      auth: string;
      successStatus: number;
      guestCurrentPlayer: null;
      expectedResponseShape: { requiredKeys: string[]; requiredEntryKeys: string[] };
    };
    getPerLevelLeaderboard: {
      path: string;
      auth: string;
      successStatus: number;
      guestCurrentPlayer: null;
      expectedResponseShape: { requiredKeys: string[]; requiredEntryKeys: string[] };
    };
  };
}

describe('Leaderboard Client-Backend Contract Fixture (RNF-07, PostgreSQL 16)', () => {
  let app: INestApplication;
  let contract: LeaderboardContractFixture;

  beforeAll(async () => {
    const fixturePath = path.resolve(
      __dirname,
      '../_support/fixtures/contracts/leaderboard-contract.fixture.json',
    );
    contract = JSON.parse(fs.readFileSync(fixturePath, 'utf-8')) as LeaderboardContractFixture;

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(CLOCK_PORT)
      .useValue(new FixedClock(['2026-12-01T10:00:00.000Z', '2026-12-01T10:05:00.000Z']))
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  beforeEach(async () => {
    await truncatePublicTables(app);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('should_satisfy_shared_json_contract_for_global_and_per_level_leaderboard_when_called', async () => {
    // Given
    const authRes = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      username: 'contract_lb_player',
      email: 'contract_lb@example.com',
      password: 'StrongPassword123!',
    });
    const token = authRes.body.accessToken as string;

    await request(app.getHttpServer())
      .put('/api/v1/progress/hexa_lines')
      .set('Authorization', `Bearer ${token}`)
      .send({ bestScore: 1200 });

    await request(app.getHttpServer())
      .put('/api/v1/progress/hexa_fit')
      .set('Authorization', `Bearer ${token}`)
      .send({ levelRecords: [{ levelNumber: 1, stars: 3, bestScore: 450 }] });

    const { getGlobalLeaderboard, getPerLevelLeaderboard } = contract.endpoints;

    // When
    const globalRes = await request(app.getHttpServer())
      .get(getGlobalLeaderboard.path)
      .set('Authorization', `Bearer ${token}`);

    const perLevelRes = await request(app.getHttpServer())
      .get(getPerLevelLeaderboard.path)
      .set('Authorization', `Bearer ${token}`);

    // Then
    expect(globalRes.status).toBe(getGlobalLeaderboard.successStatus);
    for (const key of getGlobalLeaderboard.expectedResponseShape.requiredKeys) {
      expect(globalRes.body).toHaveProperty(key);
    }
    for (const key of getGlobalLeaderboard.expectedResponseShape.requiredEntryKeys) {
      expect(globalRes.body.entries[0]).toHaveProperty(key);
      expect(globalRes.body.currentPlayer).toHaveProperty(key);
    }

    expect(perLevelRes.status).toBe(getPerLevelLeaderboard.successStatus);
    for (const key of getPerLevelLeaderboard.expectedResponseShape.requiredKeys) {
      expect(perLevelRes.body).toHaveProperty(key);
    }
    expect(perLevelRes.body.levelNumber).toBe(1);
    for (const key of getPerLevelLeaderboard.expectedResponseShape.requiredEntryKeys) {
      expect(perLevelRes.body.entries[0]).toHaveProperty(key);
    }

    // When: guest queries without Authorization header
    const guestGlobalRes = await request(app.getHttpServer()).get(getGlobalLeaderboard.path);
    const guestPerLevelRes = await request(app.getHttpServer()).get(getPerLevelLeaderboard.path);

    // Then: 200 with full contract shape and currentPlayer: null
    expect(guestGlobalRes.status).toBe(getGlobalLeaderboard.successStatus);
    for (const key of getGlobalLeaderboard.expectedResponseShape.requiredKeys) {
      expect(guestGlobalRes.body).toHaveProperty(key);
    }
    for (const key of getGlobalLeaderboard.expectedResponseShape.requiredEntryKeys) {
      expect(guestGlobalRes.body.entries[0]).toHaveProperty(key);
    }
    expect(guestGlobalRes.body.currentPlayer).toBe(getGlobalLeaderboard.guestCurrentPlayer);

    expect(guestPerLevelRes.status).toBe(getPerLevelLeaderboard.successStatus);
    for (const key of getPerLevelLeaderboard.expectedResponseShape.requiredKeys) {
      expect(guestPerLevelRes.body).toHaveProperty(key);
    }
    expect(guestPerLevelRes.body.levelNumber).toBe(1);
    for (const key of getPerLevelLeaderboard.expectedResponseShape.requiredEntryKeys) {
      expect(guestPerLevelRes.body.entries[0]).toHaveProperty(key);
    }
    expect(guestPerLevelRes.body.currentPlayer).toBe(getPerLevelLeaderboard.guestCurrentPlayer);
  });
});
