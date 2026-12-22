import {
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Column,
} from 'typeorm';

import { User } from '../../users/entities/user.entity';

@Entity({ name: 'cart_syncs' })
@Index('uq_cart_sync_customer_sync_id', ['customer', 'syncId'], {
  unique: true,
})
export class CartSync {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'customer_id' })
  customer!: User;

  @Column({ type: 'uuid', name: 'sync_id' })
  syncId!: string;

  @CreateDateColumn({ name: 'created_at' })
  created_at!: Date;
}