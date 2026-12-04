import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/main';
import { AdminBootstrapSeeder } from '../../src/modules/identity/infrastructure/out';
import { truncatePublicTables } from '../_support/truncate-tables';

describe('AdminBootstrapSeeder Integration (Supertest + PostgreSQL 16)', () => {
  const originalEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    originalEnv.SEED_ON_BOOT = process.env.SEED_ON_BOOT;
    originalEnv.ADMIN_BOOTSTRAP_EMAIL = process.env.ADMIN_BOOTSTRAP_EMAIL;
    originalEnv.ADMIN_BOOTSTRAP_USERNAME = process.env.ADMIN_BOOTSTRAP_USERNAME;
    originalEnv.ADMIN_BOOTSTRAP_PASSWORD = process.env.ADMIN_BOOTSTRAP_PASSWORD;
  });

  afterEach(() => {
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  async function bootApp(): Promise<INestApplication> {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    const app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    return app;
  }

  it('should_do_nothing_when_seed_on_boot_is_false_or_bootstrap_env_vars_are_unset', async () => {
    // Given
    process.env.SEED_ON_BOOT = 'false';
    process.env.ADMIN_BOOTSTRAP_EMAIL = 'admin@hexablock.test';
    process.env.ADMIN_BOOTSTRAP_USERNAME = 'HexaAdmin';
    process.env.ADMIN_BOOTSTRAP_PASSWORD = 'AdminPassword123!';

    const app = await bootApp();
    try {
      await truncatePublicTables(app);
      const seeder = app.get(AdminBootstrapSeeder);

      // When
      await seeder.seed();
      const loginRes = await request(app.getHttpServer()).post('/api/v1/auth/login').send({
        identifier: 'admin@hexablock.test',
        password: 'AdminPassword123!',
      });

      // Then
      expect(loginRes.status).toBe(401);
    } finally {
      await app.close();
    }
  });

  it('should_provision_admin_account_idempotently_and_allow_admin_login_when_seed_on_boot_is_true', async () => {
    // Given
    process.env.SEED_ON_BOOT = 'false';
    const app = await bootApp();
    try {
      await truncatePublicTables(app);
      process.env.SEED_ON_BOOT = 'true';
      process.env.ADMIN_BOOTSTRAP_EMAIL = 'Admin@HexaBlock.Test';
      process.env.ADMIN_BOOTSTRAP_USERNAME = 'HexaAdmin';
      process.env.ADMIN_BOOTSTRAP_PASSWORD = 'AdminPassword123!';

      const seeder = app.get(AdminBootstrapSeeder);

      // When
      await seeder.seed();
      await seeder.seed();

      const loginRes = await request(app.getHttpServer()).post('/api/v1/auth/login').send({
        identifier: 'admin@hexablock.test',
        password: 'AdminPassword123!',
      });

      // Then
      expect(loginRes.status).toBe(200);
      expect(loginRes.body.user).toMatchObject({
        email: 'admin@hexablock.test',
        username: 'HexaAdmin',
        role: 'ADMIN',
      });
    } finally {
      await app.close();
    }
  });

  it('should_promote_existing_player_account_to_admin_when_email_matches_bootstrap_env', async () => {
    // Given
    process.env.SEED_ON_BOOT = 'false';
    const app = await bootApp();
    try {
      await truncatePublicTables(app);

      const registerRes = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
        username: 'ExistingPlayer',
        email: 'promote@hexablock.test',
        password: 'PlayerPassword123!',
      });
      expect(registerRes.status).toBe(201);
      expect(registerRes.body.user.role).toBe('PLAYER');

      process.env.SEED_ON_BOOT = 'true';
      process.env.ADMIN_BOOTSTRAP_EMAIL = 'promote@hexablock.test';
      process.env.ADMIN_BOOTSTRAP_USERNAME = 'ExistingPlayer';
      process.env.ADMIN_BOOTSTRAP_PASSWORD = 'PlayerPassword123!';

      const seeder = app.get(AdminBootstrapSeeder);

      // When
      await seeder.seed();

      const loginRes = await request(app.getHttpServer()).post('/api/v1/auth/login').send({
        identifier: 'promote@hexablock.test',
        password: 'PlayerPassword123!',
      });

      // Then
      expect(loginRes.status).toBe(200);
      expect(loginRes.body.user).toMatchObject({
        email: 'promote@hexablock.test',
        username: 'ExistingPlayer',
        role: 'ADMIN',
      });
    } finally {
      await app.close();
    }
  });
});
