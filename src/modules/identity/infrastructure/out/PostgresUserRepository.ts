import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { DuplicateAccountError, UserId } from '../../../../shared/core/domain';
import { Email, User, Username } from '../../core/domain';
import { IUserRepository } from '../../ports/out';
import { UserMapper } from './UserMapper';
import { UserOrmEntity } from './UserOrmEntity';

const PG_UNIQUE_VIOLATION = '23505';

function pgErrorCode(error: unknown): string {
  if (!(error instanceof QueryFailedError)) {
    return '';
  }
  return (error.driverError as { code?: string } | undefined)?.code ?? '';
}

@Injectable()
export class PostgresUserRepository implements IUserRepository {
  constructor(
    @InjectRepository(UserOrmEntity)
    private readonly repository: Repository<UserOrmEntity>,
  ) {}

  public async findById(id: UserId): Promise<User | null> {
    const row = await this.repository.findOne({ where: { id: id.value } });
    return row ? UserMapper.toDomain(row) : null;
  }

  public async findByEmail(email: Email): Promise<User | null> {
    const row = await this.repository
      .createQueryBuilder('u')
      .where('LOWER(u.email) = :email', { email: email.value.toLowerCase() })
      .getOne();
    return row ? UserMapper.toDomain(row) : null;
  }

  public async findByUsername(username: Username): Promise<User | null> {
    const row = await this.repository
      .createQueryBuilder('u')
      .where('LOWER(u.username) = :username', { username: username.value.toLowerCase() })
      .getOne();
    return row ? UserMapper.toDomain(row) : null;
  }

  public async findByIdentifier(identifier: string): Promise<User | null> {
    const normalized = identifier.trim().toLowerCase();
    if (!normalized) {
      return null;
    }
    const row = await this.repository
      .createQueryBuilder('u')
      .where('LOWER(u.email) = :id OR LOWER(u.username) = :id', { id: normalized })
      .getOne();
    return row ? UserMapper.toDomain(row) : null;
  }

  public async save(user: User): Promise<void> {
    try {
      await this.repository.save(UserMapper.toPersistence(user));
    } catch (error: unknown) {
      if (pgErrorCode(error) === PG_UNIQUE_VIOLATION) {
        throw new DuplicateAccountError();
      }
      throw error;
    }
  }
}
