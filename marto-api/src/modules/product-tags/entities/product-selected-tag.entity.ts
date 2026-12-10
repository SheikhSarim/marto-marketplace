import {
  Entity,
  PrimaryGeneratedColumn,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Unique,
  Index,
  Column,
} from 'typeorm';
import { Product } from '../../products/entities/product.entity';
import { ProductTag } from './product-tag.entity';

@Entity({ name: 'product_selected_tags' })
@Unique('UQ_product_selected_tag', ['product_id', 'tag_id'])
@Index(['product_id'])
@Index(['tag_id'])
export class ProductSelectedTag {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  product_id!: string;

  @Column({ type: 'uuid' })
  tag_id!: string;

  @ManyToOne(() => Product, (product) => product.selectedTags, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'product_id' })
  product!: Product;

  @ManyToOne(() => ProductTag, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'tag_id' })
  tag!: ProductTag;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
