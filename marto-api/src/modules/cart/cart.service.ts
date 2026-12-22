import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

import { Cart } from './entities/cart.entity';
import { CartItem } from './entities/cartItem.entity';
import { CartSync } from './entities/cart-sync.entity';

import { Product } from '../products/entities/product.entity';

import { CartStatus } from '../../common/enums/cart-status.enum';
import { ProductStatus } from '../../common/enums/product-status.enum';
import { SellerStatus } from '../../common/enums/seller-status.enum';
import { ShopStatus } from '../../common/enums/shop-status.enum';
import { CategoryStatus } from '../../common/enums/category-status.enum';
import { DiscountType } from '../../common/enums/discount-type.enum';

import { AddCartItemDto } from './dto/add-cart-item.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';
import { SyncCartDto } from './dto/sync-cart.dto';

@Injectable()
export class CartService {
  constructor(
    @InjectRepository(Cart)
    private readonly cartRepository: Repository<Cart>,

    @InjectRepository(CartItem)
    private readonly cartItemRepository: Repository<CartItem>,

    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,

    private readonly dataSource: DataSource,
  ) {}

  // Find or create customer's active cart
  private async getOrCreateActiveCart(customerId: string) {
    let cart = await this.cartRepository.findOne({
      where: {
        customer: { id: customerId },
        status: CartStatus.ACTIVE,
      },
    });

    if (!cart) {
      cart = this.cartRepository.create({
        customer: { id: customerId },
        status: CartStatus.ACTIVE,
      });

      cart = await this.cartRepository.save(cart);
    }

    return cart;
  }

  // Calculate current effective product price
  private getEffectivePrice(product: Product): number {
    const price = Number(product.price);
    const discountValue = Number(product.discount_value);

    if (!Number.isFinite(price) || price < 0) {
      throw new BadRequestException('Invalid product price');
    }

    if (!Number.isFinite(discountValue) || discountValue < 0) {
      throw new BadRequestException('Invalid product discount');
    }

    const now = Date.now();

    const saleStart = product.sale_starts_at
      ? new Date(product.sale_starts_at).getTime()
      : null;

    const saleEnd = product.sale_ends_at
      ? new Date(product.sale_ends_at).getTime()
      : null;

    if (
      (saleStart !== null && !Number.isFinite(saleStart)) ||
      (saleEnd !== null && !Number.isFinite(saleEnd))
    ) {
      throw new BadRequestException('Invalid product sale dates');
    }

    const saleStarted = saleStart === null || saleStart <= now;

    const saleNotEnded = saleEnd === null || now <= saleEnd;

    const isSaleActive = saleStarted && saleNotEnded;

    if (!isSaleActive || product.discount_type === DiscountType.NONE) {
      return price;
    }

    if (product.discount_type === DiscountType.PERCENTAGE) {
      if (discountValue > 100) {
        throw new BadRequestException('Invalid percentage discount');
      }

      return Number((price - (price * discountValue) / 100).toFixed(2));
    }

    if (product.discount_type === DiscountType.FIXED) {
      if (discountValue > price) {
        throw new BadRequestException('Discount cannot exceed product price');
      }

      return Number((price - discountValue).toFixed(2));
    }

    throw new BadRequestException('Invalid discount type');
  }

  // Validate product, stock, seller, shop and category
  private validateCartItem(product: Product | null, quantity: number) {
    const issues: string[] = [];

    if (!product) {
      return {
        isValid: false,
        issues: ['Product is no longer available'],
      };
    }

    // Product validation
    if (
      product.status !== ProductStatus.ACTIVE ||
      product.deleted_at !== null
    ) {
      issues.push('Product is not available');
    }

    if (product.stock_quantity < quantity) {
      issues.push('Insufficient product stock');
    }

    // Seller validation
    if (
      !product.seller ||
      product.seller.status !== SellerStatus.APPROVED ||
      product.seller.approved !== true
    ) {
      issues.push('Seller is not approved');
    }

    // Shop validation
    if (
      !product.shop ||
      product.shop.status !== ShopStatus.ACTIVE ||
      product.shop.deleted_at !== null
    ) {
      issues.push('Shop is not active');
    }

    // Primary category validation
    if (
      !product.primaryCategory ||
      product.primaryCategory.status !== CategoryStatus.ACTIVE
    ) {
      issues.push('Product category is not active');
    }

    return {
      isValid: issues.length === 0,
      issues,
    };
  }

  // Get active cart with current pricing and validation
  async getCart(customerId: string) {
    const cart = await this.getOrCreateActiveCart(customerId);

    const cartWithItems = await this.cartRepository.findOne({
      where: { id: cart.id },
      relations: {
        items: {
          product: {
            images: true,
            shop: true,
            seller: true,
            primaryCategory: true,
          },
        },
      },
    });

    if (!cartWithItems) {
      return null;
    }

    return {
      ...cartWithItems,

      items: cartWithItems.items.map((item) => {
        const validation = this.validateCartItem(item.product, item.quantity);

        let effectivePrice: number | null = null;

        if (item.product) {
          try {
            effectivePrice = this.getEffectivePrice(item.product);
          } catch {
            validation.issues.push('Product pricing is invalid');
            validation.isValid = false;
          }
        }

        return {
          ...item,
          effectivePrice,
          lineTotal:
            effectivePrice !== null
              ? Number((effectivePrice * item.quantity).toFixed(2))
              : null,
          validation,
        };
      }),
    };
  }

  // Add product to cart
  async addItem(customerId: string, dto: AddCartItemDto) {
    const product = await this.productRepository.findOne({
      where: { id: dto.productId },
      relations: {
        seller: true,
        shop: true,
        primaryCategory: true,
      },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const cart = await this.getOrCreateActiveCart(customerId);

    let cartItem = await this.cartItemRepository.findOne({
      where: {
        cart: { id: cart.id },
        product: { id: product.id },
      },
    });

    const finalQuantity = (cartItem?.quantity ?? 0) + dto.quantity;

    const validation = this.validateCartItem(product, finalQuantity);

    if (!validation.isValid) {
      throw new BadRequestException({
        message: 'Product cannot be added to cart',
        issues: validation.issues,
      });
    }

    // Validate current product pricing
    this.getEffectivePrice(product);

    if (cartItem) {
      cartItem.quantity = finalQuantity;
    } else {
      cartItem = this.cartItemRepository.create({
        cart,
        product,
        quantity: finalQuantity,
      });
    }

    await this.cartItemRepository.save(cartItem);

    return this.getCart(customerId);
  }

  // Update cart item quantity
  async updateItem(customerId: string, itemId: string, dto: UpdateCartItemDto) {
    const cart = await this.getOrCreateActiveCart(customerId);

    const cartItem = await this.cartItemRepository.findOne({
      where: {
        id: itemId,
        cart: { id: cart.id },
      },
      relations: {
        product: true,
      },
    });

    if (!cartItem) {
      throw new NotFoundException('Cart item not found');
    }

    const product = await this.productRepository.findOne({
      where: { id: cartItem.product.id },
      relations: {
        seller: true,
        shop: true,
        primaryCategory: true,
      },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const validation = this.validateCartItem(product, dto.quantity);

    if (!validation.isValid) {
      throw new BadRequestException({
        message: 'Cart item cannot be updated',
        issues: validation.issues,
      });
    }

    // Validate current product pricing
    this.getEffectivePrice(product);

    cartItem.quantity = dto.quantity;

    await this.cartItemRepository.save(cartItem);

    return this.getCart(customerId);
  }

  // Remove specific cart item
  async removeItem(customerId: string, itemId: string) {
    const cart = await this.getOrCreateActiveCart(customerId);

    const cartItem = await this.cartItemRepository.findOne({
      where: {
        id: itemId,
        cart: { id: cart.id },
      },
    });

    if (!cartItem) {
      throw new NotFoundException('Cart item not found');
    }

    await this.cartItemRepository.remove(cartItem);

    return this.getCart(customerId);
  }

  // Clear complete cart
  async clearCart(customerId: string) {
    const cart = await this.getOrCreateActiveCart(customerId);

    await this.cartItemRepository.delete({
      cart: { id: cart.id },
    });

    return this.getCart(customerId);
  }

  // Synchronize guest cart with database cart
  async syncGuestCart(customerId: string, dto: SyncCartDto) {
    await this.dataSource.transaction(async (manager) => {
      const cartSyncRepository = manager.getRepository(CartSync);
      const cartRepository = manager.getRepository(Cart);
      const cartItemRepository = manager.getRepository(CartItem);
      const productRepository = manager.getRepository(Product);

      // Register sync request (idempotency)
      const syncResult = await cartSyncRepository
        .createQueryBuilder()
        .insert()
        .values({
          customer: { id: customerId },
          syncId: dto.syncId,
        })
        .orIgnore()
        .returning(['id'])
        .execute();

      // Already processed request
      if (syncResult.raw.length === 0) {
        return;
      }

      // Get or create active cart
      let cart = await cartRepository.findOne({
        where: {
          customer: { id: customerId },
          status: CartStatus.ACTIVE,
        },
      });

      if (!cart) {
        cart = cartRepository.create({
          customer: { id: customerId },
          status: CartStatus.ACTIVE,
        });

        cart = await cartRepository.save(cart);
      }

      // Empty guest cart: preserve database cart
      if (dto.items.length === 0) {
        return;
      }

      // Combine duplicate product IDs
      const guestQuantities = new Map<string, number>();

      for (const item of dto.items) {
        const current = guestQuantities.get(item.productId) ?? 0;

        guestQuantities.set(item.productId, current + item.quantity);
      }

      // Merge guest cart items
      for (const [productId, guestQuantity] of guestQuantities) {
        const product = await productRepository.findOne({
          where: { id: productId },
          relations: {
            seller: true,
            shop: true,
            primaryCategory: true,
          },
        });

        if (!product) {
          continue;
        }

        const existingItem = await cartItemRepository.findOne({
          where: {
            cart: { id: cart.id },
            product: { id: productId },
          },
        });

        const existingQuantity = existingItem?.quantity ?? 0;

        const finalQuantity = Math.min(
          existingQuantity + guestQuantity,
          product.stock_quantity,
        );

        if (finalQuantity <= 0) {
          if (existingItem) {
            await cartItemRepository.remove(existingItem);
          }

          continue;
        }

        // Validate product eligibility
        const validation = this.validateCartItem(product, finalQuantity);

        if (!validation.isValid) {
          continue;
        }

        // Validate product pricing
        try {
          this.getEffectivePrice(product);
        } catch {
          continue;
        }

        if (existingItem) {
          existingItem.quantity = finalQuantity;

          await cartItemRepository.save(existingItem);
        } else {
          const newItem = cartItemRepository.create({
            cart: { id: cart.id },
            product: { id: productId },
            quantity: finalQuantity,
          });

          await cartItemRepository.save(newItem);
        }
      }
    });

    // Return cart with validation and current pricing
    return this.getCart(customerId);
  }
}
