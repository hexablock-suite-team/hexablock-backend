import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { UserMapper } from '../../../adapters';
import { IUserRepository } from '../../../application';
import { DuplicateAccountError, Email, User, UserId, Username } from '../../../domain';
import { UserOrmEntity } from '../entities/UserOrmEntity';

function isUniqueConstraintViolation(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }
  const driverError = error.driverError as { code?: string; errno?: number } | undefined;
  const code = driverError?.code ?? '';
  // PostgreSQL unique_violation = '23505'; SQLite = 'SQLITE_CONSTRAINT'
  return code === '23505' || code.startsWith('SQLITE_CONSTRAINT');
}

@Injectable()
export class TypeOrmUserRepository implements IUserRepository {
  constructor(
    @InjectRepository(UserOrmEntity)
    private readonly repository: Repository<UserOrmEntity>,
  ) {}

  public async findById(id: UserId): Promise<User | null> {
    const row = await this.repository.findOne({ where: { id: id.value } });
    return row ? UserMapper.toDomain(row) : null;
  }

  public async findByEmail(email: Email): Promise<User | null> {
    const row = await this.repository.findOne({ where: { email: email.value } });
    return row ? UserMapper.toDomain(row) : null;
  }

  public async findByUsername(username: Username): Promise<User | null> {
    const row = await this.repository.findOne({
      where: { usernameLower: username.normalizedLower() },
    });
    return row ? UserMapper.toDomain(row) : null;
  }

  public async findByIdentifier(identifier: string): Promise<User | null> {
    const normalized = identifier.trim().toLowerCase();
    if (!normalized) {
      return null;
    }
    const row = await this.repository.findOne({
      where: [{ email: normalized }, { usernameLower: normalized }],
    });
    return row ? UserMapper.toDomain(row) : null;
  }

  public async save(user: User): Promise<void> {
    const record = UserMapper.toPersistence(user);
    try {
      await this.repository.save(record);
    } catch (error: unknown) {
      if (isUniqueConstraintViolation(error)) {
        throw new DuplicateAccountError();
      }
      throw error;
    }
  }
}
