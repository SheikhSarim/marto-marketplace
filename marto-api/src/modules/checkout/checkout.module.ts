
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { CheckoutController } from './checkout.controller';
import { CheckoutService } from './checkout.service';

import { Cart } from '../cart/entities/cart.entity';
import { Customer } from '../customers/entities/customer.entity';
import { Address } from '../addresses/entities/address.entity';
import { Product } from '../products/entities/product.entity';
import { ShippingCompany } from '../shipping-companies/entities/shipping-company.entity';

import { PaymentsModule } from '../payments/payments.module';
import { PlatformSettingsModule } from '../platform-settings/platform-settings.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Cart,
      Customer,
      Address,
      Product,
      ShippingCompany,
    ]),
    PaymentsModule,
    PlatformSettingsModule,
  ],
  controllers: [CheckoutController],
  providers: [CheckoutService],
  exports: [CheckoutService],
})
export class CheckoutModule {}
