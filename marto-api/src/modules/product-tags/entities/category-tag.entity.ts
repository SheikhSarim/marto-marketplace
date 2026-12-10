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
import { Category } from '../../categories/entities/category.entity';
import { ProductTag } from './product-tag.entity';

@Entity({ name: 'category_tags' })
@Unique('UQ_category_tag', ['category_id', 'tag_id'])
@Index(['category_id'])
@Index(['tag_id'])
export class CategoryTag {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  category_id!: string;

  @Column({ type: 'uuid' })
  tag_id!: string;

  @ManyToOne(() => Category, (category) => category.categoryTags, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'category_id' })
  category!: Category;

  @ManyToOne(() => ProductTag, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'tag_id' })
  tag!: ProductTag;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
