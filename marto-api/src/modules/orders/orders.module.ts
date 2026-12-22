import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Address } from '../addresses/entities/address.entity';
import { Order } from './entities/order.entity';
import { OrderItem } from './entities/order-item.entity';
import { PlatformFeeTransaction } from '../platform-fees/entities/platform-fee-transaction.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Address,
      Order,
      OrderItem,
      PlatformFeeTransaction,
    ]),
  ],
  controllers: [OrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
