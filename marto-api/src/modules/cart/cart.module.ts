import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Cart } from './entities/cart.entity';
import { CartItem } from './entities/cartItem.entity';
import { Product } from '../products/entities/product.entity';

import { CartController } from './cart.controller';
import { CartService } from './cart.service';
import { CartSync } from './entities/cart-sync.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Cart, CartItem, CartSync, Product])],
  controllers: [CartController],
  providers: [CartService],
  exports: [CartService],
})
export class CartModule {}
