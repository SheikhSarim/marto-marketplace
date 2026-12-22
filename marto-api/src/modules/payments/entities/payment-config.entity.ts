import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity({ name: 'payment_config' })
export class PaymentConfig {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'singleton_key', type: 'varchar', length: 50, unique: true, default: 'default' })
  singletonKey!: string;

  @Column({ name: 'cod_enabled', type: 'boolean', default: true })
  codEnabled!: boolean;

  @Column({ name: 'online_payment_enabled', type: 'boolean', default: true })
  onlinePaymentEnabled!: boolean;

  @Column({ name: 'dummy_payment_mode_enabled', type: 'boolean', default: true })
  dummyPaymentModeEnabled!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
