
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { ProductTagStatus } from '../../../common/enums/product-tag-status.enum';

@Entity({ name: 'product_tags' })
@Index(['slug'], { unique: true })
export class ProductTag {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 100 })
  name!: string;

  @Column({ type: 'varchar', length: 120 })
  slug!: string;

  @Column({
    type: 'enum',
    enum: ProductTagStatus,
    enumName: 'product_tag_status_enum',
    default: ProductTagStatus.ACTIVE,
  })
  status!: ProductTagStatus;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at!: Date;
}
