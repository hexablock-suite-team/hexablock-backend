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

interface ProgressContractFixture {
  endpoints: {
    syncEndless: {
      path: string;
      successStatus: number;
      sampleRequest: { bestScore: number };
      expectedResponseShape: { requiredKeys: string[] };
    };
    syncLevelBased: {
      path: string;
      successStatus: number;
      sampleRequest: { levelRecords: Array<Record<string, unknown>> };
      expectedResponseShape: { requiredKeys: string[]; requiredLevelRecordKeys: string[] };
    };
    getAllProgress: {
      path: string;
      successStatus: number;
      expectedVariants: string[];
    };
  };
}

describe('Progress Client-Backend Contract Fixture (RNF-07, PostgreSQL 16)', () => {
  let app: INestApplication;
  let contract: ProgressContractFixture;

  beforeAll(async () => {
    const fixturePath = path.resolve(
      __dirname,
      '../_support/fixtures/contracts/progress-contract.fixture.json',
    );
    contract = JSON.parse(fs.readFileSync(fixturePath, 'utf-8')) as ProgressContractFixture;

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(CLOCK_PORT)
      .useValue(new FixedClock(['2026-11-29T12:00:00.000Z']))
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

  it('should_satisfy_shared_json_contract_for_progress_sync_and_hydration_when_called', async () => {
    // Given
    const authRes = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      username: 'contract_player',
      email: 'contract_progress@example.com',
      password: 'StrongPassword123!',
    });
    const token = authRes.body.accessToken as string;
    const { syncEndless, syncLevelBased, getAllProgress } = contract.endpoints;

    // When
    const endlessRes = await request(app.getHttpServer())
      .put(syncEndless.path)
      .set('Authorization', `Bearer ${token}`)
      .send(syncEndless.sampleRequest);

    const levelBasedRes = await request(app.getHttpServer())
      .put(syncLevelBased.path)
      .set('Authorization', `Bearer ${token}`)
      .send(syncLevelBased.sampleRequest);

    const hydrateRes = await request(app.getHttpServer())
      .get(getAllProgress.path)
      .set('Authorization', `Bearer ${token}`);

    // Then
    expect(endlessRes.status).toBe(syncEndless.successStatus);
    for (const key of syncEndless.expectedResponseShape.requiredKeys) {
      expect(endlessRes.body).toHaveProperty(key);
    }

    expect(levelBasedRes.status).toBe(syncLevelBased.successStatus);
    for (const key of syncLevelBased.expectedResponseShape.requiredKeys) {
      expect(levelBasedRes.body).toHaveProperty(key);
    }
    expect(levelBasedRes.body.bestScore).toBe(420);
    for (const key of syncLevelBased.expectedResponseShape.requiredLevelRecordKeys) {
      expect(levelBasedRes.body.levelRecords[0]).toHaveProperty(key);
    }

    expect(hydrateRes.status).toBe(getAllProgress.successStatus);
    expect((hydrateRes.body.items as Array<{ gameId: string }>).map((item) => item.gameId)).toEqual(
      getAllProgress.expectedVariants,
    );
  });
});
