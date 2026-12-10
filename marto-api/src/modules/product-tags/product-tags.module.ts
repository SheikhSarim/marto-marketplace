import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ProductTag } from './entities/product-tag.entity';
import { CategoryTag } from './entities/category-tag.entity';
import { ProductSelectedTag } from './entities/product-selected-tag.entity';
import { Category } from '../categories/entities/category.entity';

import { ProductTagsController } from './product-tag.controller';
import { ProductTagsService } from './product-tags.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ProductTag,
      CategoryTag,
      ProductSelectedTag,
      Category,
    ]),
  ],
  controllers: [ProductTagsController],
  providers: [ProductTagsService],
  exports: [TypeOrmModule, ProductTagsService],
})
export class ProductTagsModule {}
