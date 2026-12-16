import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';

import { Seller } from '../../sellers/entities/seller.entity';

export enum PlatformFeeTransactionStatus {
  PENDING = 'PENDING',
  COLLECTED = 'COLLECTED',
  SETTLED = 'SETTLED',
  WAIVED = 'WAIVED',
}

export enum PlatformFeeCollectionMethod {
  ONLINE_CHECKOUT = 'ONLINE_CHECKOUT',
  SELLER_SETTLEMENT = 'SELLER_SETTLEMENT',
  MANUAL = 'MANUAL',
}

@Entity({ name: 'platform_fee_transactions' })
export class PlatformFeeTransaction {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  // Seller associated with the Child Order receiving the fee allocation
  @ManyToOne(() => Seller, (seller) => seller.platformFeeTransactions, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'seller_id', referencedColumnName: 'id' })
  seller!: Seller;

  // Future Parent Order reference
  @Column({ name: 'parent_order_id', type: 'uuid' })
  parent_order_id!: string;

  // Future Child Order receiving the platform fee allocation
  @Column({ name: 'allocated_child_order_id', type: 'uuid' })
  allocated_child_order_id!: string;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  amount!: string;

  @Column({
    type: 'enum',
    enum: PlatformFeeTransactionStatus,
    enumName: 'platform_fee_transaction_status_enum',
    default: PlatformFeeTransactionStatus.PENDING,
  })
  status!: PlatformFeeTransactionStatus;

  @Column({
    type: 'enum',
    enum: PlatformFeeCollectionMethod,
    enumName: 'platform_fee_collection_method_enum',
    nullable: true,
  })
  collection_method!: PlatformFeeCollectionMethod | null;

  @Column({ type: 'timestamptz', nullable: true })
  collected_at!: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
