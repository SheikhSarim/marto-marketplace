import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'platform_settings' })
export class PlatformSetting {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'singleton_key',
    type: 'varchar',
    length: 50,
    unique: true,
    default: 'default',
  })
  singletonKey!: string;

  @Column({
    name: 'platform_fee',
    type: 'integer',
    default: 10,
  })
  platformFee!: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
