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

interface AuthContractFixture {
  endpoints: {
    register: {
      path: string;
      successStatus: number;
      sampleRequest: { username: string; email: string; password: string };
      expectedResponseShape: {
        requiredTopLevelKeys: string[];
        requiredUserKeys: string[];
        forbiddenKeys: string[];
        expectedNormalizedEmail: string;
        expectedDefaultRole: string;
        expectedExpiresInSeconds: number;
      };
    };
    login: {
      path: string;
      successStatus: number;
      sampleRequest: { identifier: string; password: string };
      expectedResponseShape: {
        requiredTopLevelKeys: string[];
        requiredUserKeys: string[];
        forbiddenKeys: string[];
        expectedExpiresInSeconds: number;
      };
    };
    logout: {
      path: string;
      requiresBearerAuth: boolean;
      successStatus: number;
      expectedResponseShape: {
        requiredTopLevelKeys: string[];
      };
    };
    errorEnvelope: {
      requiredKeys: string[];
      forbiddenKeys: string[];
      statusCodes: {
        invalidInput: number;
        invalidCredentials: number;
        expiredOrInvalidToken: number;
        duplicateAccount: number;
      };
    };
  };
}

describe('Auth Client-Backend Contract Fixture (RNF-07, PostgreSQL 16)', () => {
  let app: INestApplication;
  let contract: AuthContractFixture;

  beforeAll(async () => {
    const fixturePath = path.resolve(
      __dirname,
      '../_support/fixtures/contracts/auth-contract.fixture.json',
    );
    contract = JSON.parse(fs.readFileSync(fixturePath, 'utf-8')) as AuthContractFixture;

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

  it('should_satisfy_shared_json_contract_for_register_login_logout_and_errors_when_called', async () => {
    // Given
    const { register, login, logout, errorEnvelope } = contract.endpoints;

    // When
    const registerRes = await request(app.getHttpServer())
      .post(register.path)
      .send(register.sampleRequest);
    const loginRes = await request(app.getHttpServer()).post(login.path).send(login.sampleRequest);
    const logoutRes = await request(app.getHttpServer())
      .post(logout.path)
      .set('Authorization', `Bearer ${loginRes.body.accessToken as string}`);
    const unauthenticatedLogoutRes = await request(app.getHttpServer()).post(logout.path);
    const duplicateRes = await request(app.getHttpServer())
      .post(register.path)
      .send(register.sampleRequest);

    // Then
    expect(registerRes.status).toBe(register.successStatus);
    for (const key of register.expectedResponseShape.requiredTopLevelKeys) {
      expect(registerRes.body).toHaveProperty(key);
    }
    for (const key of register.expectedResponseShape.requiredUserKeys) {
      expect(registerRes.body.user).toHaveProperty(key);
    }
    for (const forbidden of register.expectedResponseShape.forbiddenKeys) {
      expect(registerRes.body).not.toHaveProperty(forbidden);
      expect(registerRes.body.user).not.toHaveProperty(forbidden);
    }
    expect(registerRes.body.user.email).toBe(
      register.expectedResponseShape.expectedNormalizedEmail,
    );
    expect(registerRes.body.user.role).toBe(register.expectedResponseShape.expectedDefaultRole);
    expect(registerRes.body.expiresInSeconds).toBe(
      register.expectedResponseShape.expectedExpiresInSeconds,
    );
    expect(registerRes.body.expiresAt).toBe('2026-11-30T12:00:00.000Z');

    expect(loginRes.status).toBe(login.successStatus);
    for (const key of login.expectedResponseShape.requiredTopLevelKeys) {
      expect(loginRes.body).toHaveProperty(key);
    }
    expect(loginRes.body.expiresInSeconds).toBe(
      login.expectedResponseShape.expectedExpiresInSeconds,
    );
    expect(loginRes.body.expiresAt).toBe('2026-11-30T12:00:00.000Z');

    expect(logoutRes.status).toBe(logout.successStatus);
    for (const key of logout.expectedResponseShape.requiredTopLevelKeys) {
      expect(logoutRes.body).toHaveProperty(key);
    }

    expect(unauthenticatedLogoutRes.status).toBe(errorEnvelope.statusCodes.expiredOrInvalidToken);

    expect(duplicateRes.status).toBe(errorEnvelope.statusCodes.duplicateAccount);
    for (const key of errorEnvelope.requiredKeys) {
      expect(duplicateRes.body).toHaveProperty(key);
    }
    for (const forbidden of errorEnvelope.forbiddenKeys) {
      expect(duplicateRes.body).not.toHaveProperty(forbidden);
    }
  });
});
