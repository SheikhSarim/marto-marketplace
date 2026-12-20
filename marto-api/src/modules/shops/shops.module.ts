import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ShopsController } from './shops.controller';
import { ShopsPublicController } from './shops-public.controller';
import { ShopsStorefrontAdminController } from './shops-storefront-admin.controller';
import { ShopsService } from './shops.service';
import { Shop } from './entities/shop.entity';
import { Product } from '../products/entities/product.entity';
import { UploadsModule } from 'src/common/uploads/uploads.module';
import { ShopCategory } from '../shop-categories/entities/shop-category.entity';
import { PaginationModule } from '../../common/pagination.module';
import { ShippingCompaniesModule } from '../shipping-companies/shipping-companies.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Shop, ShopCategory, Product]),
    UploadsModule,
    PaginationModule,
    ShippingCompaniesModule,
  ],
  controllers: [ShopsController, ShopsPublicController, ShopsStorefrontAdminController],
  providers: [ShopsService],
})
export class ShopsModule {}
