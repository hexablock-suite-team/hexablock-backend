import * as fs from 'fs';
import * as path from 'path';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { CLOCK_PORT } from '../../src/application';
import { AppModule } from '../../src/infrastructure/app.module';
import { configureApp } from '../../src/main';
import { FixedClock } from '../_support/fakes/FixedClock';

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
      };
    };
    logout: {
      path: string;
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

describe('Auth Client-Backend Contract Fixture (RNF-07)', () => {
  let app: INestApplication;
  let contract: AuthContractFixture;

  beforeAll(() => {
    const fixturePath = path.resolve(
      __dirname,
      '../_support/fixtures/contracts/auth-contract.fixture.json',
    );
    contract = JSON.parse(fs.readFileSync(fixturePath, 'utf-8')) as AuthContractFixture;
  });

  beforeEach(async () => {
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

  afterEach(async () => {
    await app.close();
  });

  it('should_satisfy_shared_json_contract_for_register_login_logout_and_errors_when_called', async () => {
    // Given
    const { register, login, logout, errorEnvelope } = contract.endpoints;

    // When
    const registerRes = await request(app.getHttpServer())
      .post(register.path)
      .send(register.sampleRequest);
    const loginRes = await request(app.getHttpServer()).post(login.path).send(login.sampleRequest);
    const logoutRes = await request(app.getHttpServer()).post(logout.path);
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

    expect(loginRes.status).toBe(login.successStatus);
    for (const key of login.expectedResponseShape.requiredTopLevelKeys) {
      expect(loginRes.body).toHaveProperty(key);
    }

    expect(logoutRes.status).toBe(logout.successStatus);
    for (const key of logout.expectedResponseShape.requiredTopLevelKeys) {
      expect(logoutRes.body).toHaveProperty(key);
    }

    expect(duplicateRes.status).toBe(errorEnvelope.statusCodes.duplicateAccount);
    for (const key of errorEnvelope.requiredKeys) {
      expect(duplicateRes.body).toHaveProperty(key);
    }
    for (const forbidden of errorEnvelope.forbiddenKeys) {
      expect(duplicateRes.body).not.toHaveProperty(forbidden);
    }
  });
});
