
import {
    Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import { User } from '../../users/entities/user.entity';
import { CartStatus } from '../../../common/enums/cart-status.enum';
import { CartItem } from './cartItem.entity';

@Entity({ name: 'carts' })
@Index('idx_carts_customer_status', ['customer', 'status'])
export class Cart {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => User, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'customer_id',
    referencedColumnName: 'id',
  })
  customer!: User;

  @Column({
    type: 'enum',
    enum: CartStatus,
    enumName: 'cart_status_enum',
    default: CartStatus.ACTIVE,
  })
  status!: CartStatus;

  @OneToMany(() => CartItem, (item) => item.cart)
  items!: CartItem[];

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at!: Date;
}
