import { Column, Entity, PrimaryColumn } from 'typeorm';
import { UserRoleLiteral } from '../../../../shared/core/domain';

@Entity({ name: 'users' })
export class UserOrmEntity {
  @PrimaryColumn({ type: 'uuid' })
  public id!: string;

  @Column({ type: 'varchar', length: 32 })
  public username!: string;

  @Column({ type: 'varchar', length: 254 })
  public email!: string;

  @Column({ name: 'password_hash', type: 'varchar', length: 255 })
  public passwordHash!: string;

  @Column({ type: 'varchar', length: 16 })
  public role!: UserRoleLiteral;

  @Column({ name: 'created_at', type: 'timestamptz' })
  public createdAt!: Date;
}
