import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ShippingCompany } from './entities/shipping-company.entity';
import { ShippingCompaniesService } from './shipping-companies.service';
import { ShippingCompaniesAdminController } from './shipping-companies-admin.controller';
import { ShippingCompaniesController } from './shipping-companies.controller';
import { UploadsModule } from '../../common/uploads/uploads.module';
import { PaginationModule } from 'src/common/pagination.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([ShippingCompany]),
    UploadsModule,
    PaginationModule,
  ],
  controllers: [ShippingCompaniesAdminController, ShippingCompaniesController],
  providers: [ShippingCompaniesService],
  exports: [ShippingCompaniesService],
})
export class ShippingCompaniesModule {}
