import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { UserRoleLiteral } from '../../../domain';

@Entity({ name: 'users' })
export class UserOrmEntity {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  public id!: string;

  @Column({ type: 'varchar', length: 32 })
  public username!: string;

  @Index('IDX_users_username_lower', { unique: true })
  @Column({ name: 'username_lower', type: 'varchar', length: 32 })
  public usernameLower!: string;

  @Index('IDX_users_email', { unique: true })
  @Column({ type: 'varchar', length: 254 })
  public email!: string;

  @Column({ name: 'password_hash', type: 'varchar', length: 255 })
  public passwordHash!: string;

  @Column({ type: 'varchar', length: 16 })
  public role!: UserRoleLiteral;

  @Column({ name: 'created_at_iso', type: 'varchar', length: 40 })
  public createdAtIso!: string;
}
