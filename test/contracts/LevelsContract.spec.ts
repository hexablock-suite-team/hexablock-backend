import * as fs from 'fs';
import * as path from 'path';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/main';
import { HexaFitLevelsSeeder } from '../../src/modules/levels/infrastructure/out';
import { ITokenService, TOKEN_SERVICE_PORT } from '../../src/shared/ports/out';
import { truncatePublicTables } from '../_support/truncate-tables';

interface LevelsContractFixture {
  endpoints: {
    listLevels: {
      path: string;
      requiresBearerAuth: boolean;
      queryParam: string;
      supportedGameId: string;
      endlessGameIds: string[];
      successStatus: number;
      notModifiedStatus: number;
      expectedItemKeys: string[];
      expectedConfigKeys: string[];
      allowedDifficulties: string[];
    };
    publishLevel: {
      method: string;
      path: string;
      requiresAdminRole: boolean;
      createdStatus: number;
      duplicateStatus: number;
      forbiddenStatus: number;
      expectedKeys: string[];
    };
    updateLevel: {
      method: string;
      pathTemplate: string;
      requiresAdminRole: boolean;
      successStatus: number;
      notFoundStatus: number;
      forbiddenStatus: number;
      expectedKeys: string[];
    };
    errorEnvelope: {
      requiredKeys: string[];
      forbiddenKeys: string[];
      statusCodes: {
        missingGameId: number;
        unsupportedGameId: number;
        endlessVariant: number;
      };
    };
  };
}

describe('Levels Client-Backend Contract Fixture (RNF-07, PostgreSQL 16)', () => {
  let app: INestApplication;
  let contract: LevelsContractFixture;

  beforeAll(async () => {
    const fixturePath = path.resolve(
      __dirname,
      '../_support/fixtures/contracts/levels-contract.fixture.json',
    );
    contract = JSON.parse(fs.readFileSync(fixturePath, 'utf-8')) as LevelsContractFixture;

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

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

  it('should_satisfy_shared_json_contract_for_public_levels_catalog_and_errors_when_called', async () => {
    // Given
    const { listLevels, errorEnvelope } = contract.endpoints;
    const prevSeedOnBoot = process.env.SEED_ON_BOOT;
    process.env.SEED_ON_BOOT = 'true';
    try {
      await app.get(HexaFitLevelsSeeder).seed();
    } finally {
      if (prevSeedOnBoot === undefined) {
        delete process.env.SEED_ON_BOOT;
      } else {
        process.env.SEED_ON_BOOT = prevSeedOnBoot;
      }
    }

    // When
    const catalogRes = await request(app.getHttpServer()).get(
      `${listLevels.path}?${listLevels.queryParam}=${listLevels.supportedGameId}`,
    );
    const etag = catalogRes.headers.etag as string;
    const notModifiedRes = await request(app.getHttpServer())
      .get(`${listLevels.path}?${listLevels.queryParam}=${listLevels.supportedGameId}`)
      .set('If-None-Match', etag);
    const missingGameIdRes = await request(app.getHttpServer()).get(listLevels.path);
    const endlessRes = await request(app.getHttpServer()).get(
      `${listLevels.path}?${listLevels.queryParam}=${listLevels.endlessGameIds[0]}`,
    );

    // Then
    expect(catalogRes.status).toBe(listLevels.successStatus);
    expect(typeof etag).toBe('string');
    expect(catalogRes.body.length).toBeGreaterThanOrEqual(15);

    const firstLevel = catalogRes.body[0] as Record<string, unknown>;
    for (const key of listLevels.expectedItemKeys) {
      expect(firstLevel).toHaveProperty(key);
    }
    const config = firstLevel.config as Record<string, unknown>;
    for (const key of listLevels.expectedConfigKeys) {
      expect(config).toHaveProperty(key);
    }
    expect(listLevels.allowedDifficulties).toContain(firstLevel.difficulty);

    expect(notModifiedRes.status).toBe(listLevels.notModifiedStatus);

    expect(missingGameIdRes.status).toBe(errorEnvelope.statusCodes.missingGameId);
    expect(endlessRes.status).toBe(errorEnvelope.statusCodes.endlessVariant);
    for (const key of errorEnvelope.requiredKeys) {
      expect(missingGameIdRes.body).toHaveProperty(key);
      expect(endlessRes.body).toHaveProperty(key);
    }
    for (const forbidden of errorEnvelope.forbiddenKeys) {
      expect(missingGameIdRes.body).not.toHaveProperty(forbidden);
      expect(endlessRes.body).not.toHaveProperty(forbidden);
    }
  });

  it('should_satisfy_shared_json_contract_for_admin_level_publish_and_update_when_called', async () => {
    // Given
    const { publishLevel, updateLevel } = contract.endpoints;
    const tokenService = app.get<ITokenService>(TOKEN_SERVICE_PORT);
    const issued = await tokenService.issueAccessToken({
      sub: '00000000-0000-4000-8000-000000000001',
      username: 'contract_admin',
      email: 'contract_admin@example.com',
      role: 'ADMIN',
    });
    const adminToken = issued.accessToken;
    const config = {
      figure: {
        cells: [
          { q: 0, r: 0 },
          { q: 1, r: 0 },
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
      ],
      parMoves: 1,
    };

    // When
    const publishRes = await request(app.getHttpServer())
      .post(publishLevel.path)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        gameId: 'hexa_fit',
        levelNumber: 40,
        difficulty: 'EASY',
        config,
      });
    const updateRes = await request(app.getHttpServer())
      .put('/api/v1/levels/hexa_fit/40')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        difficulty: 'HARD',
        config: { ...config, parMoves: 2 },
      });

    // Then
    expect(publishRes.status).toBe(publishLevel.createdStatus);
    for (const key of publishLevel.expectedKeys) {
      expect(publishRes.body).toHaveProperty(key);
    }
    expect(publishRes.body.version).toBe(1);

    expect(updateRes.status).toBe(updateLevel.successStatus);
    for (const key of updateLevel.expectedKeys) {
      expect(updateRes.body).toHaveProperty(key);
    }
    expect(updateRes.body.version).toBe(2);
  });
});
