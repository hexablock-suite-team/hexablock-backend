import { Inject, Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UserId, UserRole } from '../../../../shared/core/domain';
import {
  CLOCK_PORT,
  IClock,
  ID_GENERATOR_PORT,
  IIdGenerator,
  ILoggerPort,
  LOGGER_PORT,
} from '../../../../shared/ports/out';
import { Email, User, Username } from '../../core/domain';
import {
  IPasswordHasher,
  IUserRepository,
  PASSWORD_HASHER_PORT,
  USER_REPOSITORY_PORT,
} from '../../ports/out';

/**
 * Idempotent ADMIN account bootstrapper (`UC-012`, `Q19`).
 * Runs on startup only when `SEED_ON_BOOT=true` and all `ADMIN_BOOTSTRAP_*` variables are set.
 */
@Injectable()
export class AdminBootstrapSeeder implements OnApplicationBootstrap {
  constructor(
    private readonly configService: ConfigService,
    @Inject(USER_REPOSITORY_PORT)
    private readonly userRepository: IUserRepository,
    @Inject(PASSWORD_HASHER_PORT)
    private readonly passwordHasher: IPasswordHasher,
    @Inject(ID_GENERATOR_PORT)
    private readonly idGenerator: IIdGenerator,
    @Inject(CLOCK_PORT)
    private readonly clock: IClock,
    @Inject(LOGGER_PORT)
    private readonly logger: ILoggerPort,
  ) {}

  public async onApplicationBootstrap(): Promise<void> {
    await this.seed();
  }

  public async seed(): Promise<void> {
    const seedOnBoot =
      process.env.SEED_ON_BOOT ?? this.configService.get<string>('SEED_ON_BOOT') ?? 'false';
    if (seedOnBoot.trim().toLowerCase() !== 'true') {
      return;
    }

    const rawEmail = (
      process.env.ADMIN_BOOTSTRAP_EMAIL ??
      this.configService.get<string>('ADMIN_BOOTSTRAP_EMAIL') ??
      ''
    ).trim();
    const rawUsername = (
      process.env.ADMIN_BOOTSTRAP_USERNAME ??
      this.configService.get<string>('ADMIN_BOOTSTRAP_USERNAME') ??
      ''
    ).trim();
    const rawPassword =
      process.env.ADMIN_BOOTSTRAP_PASSWORD ??
      this.configService.get<string>('ADMIN_BOOTSTRAP_PASSWORD') ??
      '';

    if (!rawEmail || !rawUsername || rawPassword.trim().length === 0) {
      return;
    }

    const email = Email.of(rawEmail);
    const username = Username.of(rawUsername);

    const existing =
      (await this.userRepository.findByEmail(email)) ??
      (await this.userRepository.findByUsername(username));

    if (existing) {
      if (existing.role.equals(UserRole.ADMIN)) {
        return;
      }

      const promoted = User.create({
        id: existing.id,
        username: existing.username,
        email: existing.email,
        passwordHash: existing.passwordHash,
        role: UserRole.ADMIN,
        createdAt: existing.createdAt,
      });
      await this.userRepository.save(promoted);
      this.logger.info('[Seed] Promoted existing account to ADMIN', {
        userId: promoted.id.value,
        email: promoted.email.value,
      });
      return;
    }

    const passwordHash = await this.passwordHasher.hash(rawPassword);
    const admin = User.create({
      id: UserId.of(this.idGenerator.generate()),
      username,
      email,
      passwordHash,
      role: UserRole.ADMIN,
      createdAt: this.clock.now(),
    });
    await this.userRepository.save(admin);
    this.logger.info('[Seed] Provisioned bootstrap ADMIN account', {
      userId: admin.id.value,
      email: admin.email.value,
    });
  }
}
