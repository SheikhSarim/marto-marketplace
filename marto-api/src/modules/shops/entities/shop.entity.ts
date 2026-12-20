
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from 'typeorm';

import { Seller } from '../../sellers/entities/seller.entity';
import { Product } from '../../products/entities/product.entity';
import { Order } from '../../orders/entities/order.entity';
import { ShopCategory } from '../../shop-categories/entities/shop-category.entity';
import { Category } from '../../categories/entities/category.entity';

import { ShopStatus } from 'src/common/enums/shop-status.enum';
import { DisabledBy } from 'src/common/enums/disable-by.enum';

@Entity({ name: 'shops' })
@Index('idx_shops_shop_category_id', ['shopCategory'])
@Index('idx_shops_featured_status', ['is_featured', 'status'])
export class Shop {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => Seller, (seller) => seller.shops, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'seller_id', referencedColumnName: 'id' })
  seller!: Seller;

  // Marketplace-level category managed by Super Admin.
  @ManyToOne(() => ShopCategory, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'shop_category_id', referencedColumnName: 'id' })
  shopCategory!: ShopCategory;

  @Column({ type: 'varchar', length: 150 })
  name!: string;

  // Curated by Super Admin for public storefront placement.
  @Column({ type: 'boolean', default: false })
  is_featured!: boolean;

  @Column({ type: 'text', nullable: true })
  description?: string | null;

  // Used only when the selected ShopCategory is "Other".
  @Column({ type: 'varchar', length: 150, nullable: true })
  custom_category_name!: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  logo_url?: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  cover_image_url?: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  logo_public_id?: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  cover_image_public_id?: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  address?: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  city?: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  contact_phone?: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  contact_email?: string | null;

  @Column({ type: 'jsonb', nullable: true })
  opening_hours?: Record<
    string,
    {
      open: string;
      close: string;
      is_closed?: boolean;
    }
  > | null;

  @Column({ type: 'text', nullable: true })
  delivery_information?: string | null;

  @Column({
    type: 'enum',
    enum: ShopStatus,
    enumName: 'shop_status_enum',
    default: ShopStatus.ACTIVE,
  })
  status!: ShopStatus;

  @Column({
    type: 'enum',
    enum: DisabledBy,
    enumName: 'shop_disabled_by_enum',
    nullable: true,
  })
  disabled_by?: DisabledBy | null;

  @OneToMany(() => Product, (product) => product.shop)
  products!: Product[];

  // Shop-owned custom ProductCategories / collections.
  @OneToMany(() => Category, (category) => category.shop)
  productCategories!: Category[];

  @OneToMany(() => Order, (order) => order.shop)
  orders!: Order[];

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at!: Date;

  @DeleteDateColumn({ type: 'timestamptz', nullable: true })
  deleted_at!: Date | null;
}
