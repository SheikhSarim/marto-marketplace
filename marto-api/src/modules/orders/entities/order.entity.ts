import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Customer } from '../../customers/entities/customer.entity';
import { Seller } from '../../sellers/entities/seller.entity';
import { Shop } from 'src/modules/shops/entities/shop.entity';
import { Address } from 'src/modules/addresses/entities/address.entity';
import { OrderItem } from './order-item.entity';
import { PlatformFeeTransaction } from 'src/modules/platform-fees/entities/platform-fee-transaction.entity';
import { PaymentStatus } from 'src/common/enums/payment-status.enum';
import { OrderStatus } from 'src/common/enums/order-status.enum';
import { PaymentMethod } from 'src/common/enums/payment-method.enum';

@Entity({ name: 'orders' })
export class Order {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  // @ManyToOne(() => Customer, (customer) => customer.orders, {
  //   nullable: false,
  //   onDelete: 'RESTRICT',
  // })
  // @JoinColumn({ name: 'customer_id', referencedColumnName: 'id' })
  // customer!: Customer;

  @ManyToOne(() => Seller, (seller) => seller.orders, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'seller_id', referencedColumnName: 'id' })
  seller!: Seller;

  @ManyToOne(() => Shop, (shop) => shop.orders, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'shop_id', referencedColumnName: 'id' })
  shop!: Shop;

  @ManyToOne(() => Address, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'delivery_address_id', referencedColumnName: 'id' })
  deliveryAddress!: Address | null;

  @OneToMany(() => OrderItem, (item) => item.order, { cascade: ['insert'] })
  items!: OrderItem[];

  // @OneToMany(() => PlatformFeeTransaction, (transaction) => transaction.order)
  // platformFeeTransactions!: PlatformFeeTransaction[];

  @Column({ type: 'varchar', length: 40, unique: true })
  order_number!: string;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  subtotal!: string;

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  delivery_fee!: string;

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  platform_fee!: string;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  total!: string;

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  seller_earning!: string;

  @Column({
    type: 'enum',
    enum: PaymentMethod,
    enumName: 'payment_method_enum',
  })
  payment_method!: PaymentMethod;

  @Column({
    type: 'enum',
    enum: PaymentStatus,
    enumName: 'payment_status_enum',
    default: PaymentStatus.PENDING,
  })
  payment_status!: PaymentStatus;

  @Column({
    type: 'enum',
    enum: OrderStatus,
    enumName: 'order_status_enum',
    default: OrderStatus.PENDING,
  })
  status!: OrderStatus;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at!: Date;
}
