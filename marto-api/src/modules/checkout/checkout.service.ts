import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Cart } from '../cart/entities/cart.entity';
import { Customer } from '../customers/entities/customer.entity';
import { Address } from '../addresses/entities/address.entity';
import { ShippingCompany } from '../shipping-companies/entities/shipping-company.entity';

import { Product } from '../products/entities/product.entity';

import { CartStatus } from '../../common/enums/cart-status.enum';
import { ProductStatus } from '../../common/enums/product-status.enum';
import { SellerStatus } from '../../common/enums/seller-status.enum';
import { ShopStatus } from '../../common/enums/shop-status.enum';
import { CategoryStatus } from '../../common/enums/category-status.enum';
import { DiscountType } from '../../common/enums/discount-type.enum';

import { PaymentsService } from '../payments/payments.service';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';

import { CheckoutPreviewDto } from './dto/checkout-previe.dto';

@Injectable()
export class CheckoutService {
  constructor(
    @InjectRepository(Cart)
    private readonly cartRepository: Repository<Cart>,

    @InjectRepository(Customer)
    private readonly customerRepository: Repository<Customer>,

    @InjectRepository(Address)
    private readonly addressRepository: Repository<Address>,

    @InjectRepository(ShippingCompany)
    private readonly shippingCompanyRepository: Repository<ShippingCompany>,

    private readonly paymentsService: PaymentsService,
    private readonly platformSettingsService: PlatformSettingsService,
  ) {}

  private toMoney(value: number): number {
    return Number(value.toFixed(2));
  }

  private normalizeCity(city: string): string {
    return city.trim().toLowerCase().replace(/\s+/g, ' ');
  }

  private getEffectivePrice(product: Product): number {
    const price = Number(product.price);
    const discountValue = Number(product.discount_value);

    if (!Number.isFinite(price) || price < 0) {
      throw new BadRequestException(
        `Invalid price for product "${product.name}"`,
      );
    }

    if (!Number.isFinite(discountValue) || discountValue < 0) {
      throw new BadRequestException(
        `Invalid discount for product "${product.name}"`,
      );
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
      throw new BadRequestException(
        `Invalid sale dates for product "${product.name}"`,
      );
    }

    const saleStarted = saleStart === null || saleStart <= now;
    const saleNotEnded = saleEnd === null || now <= saleEnd;

    if (
      !saleStarted ||
      !saleNotEnded ||
      product.discount_type === DiscountType.NONE
    ) {
      return price;
    }

    if (product.discount_type === DiscountType.PERCENTAGE) {
      if (discountValue > 100) {
        throw new BadRequestException(
          `Invalid percentage discount for "${product.name}"`,
        );
      }

      return this.toMoney(price - (price * discountValue) / 100);
    }

    if (product.discount_type === DiscountType.FIXED) {
      if (discountValue > price) {
        throw new BadRequestException(
          `Discount exceeds price for "${product.name}"`,
        );
      }

      return this.toMoney(price - discountValue);
    }

    throw new BadRequestException(
      `Invalid discount type for "${product.name}"`,
    );
  }

  private validateProduct(product: Product, quantity: number): string[] {
    const issues: string[] = [];

    if (
      product.status !== ProductStatus.ACTIVE ||
      product.deleted_at !== null
    ) {
      issues.push('Product is not available');
    }

    if (product.stock_quantity < quantity) {
      issues.push('Insufficient stock');
    }

    if (
      !product.seller ||
      product.seller.status !== SellerStatus.APPROVED ||
      product.seller.approved !== true
    ) {
      issues.push('Seller is not approved');
    }

    if (
      !product.shop ||
      product.shop.status !== ShopStatus.ACTIVE ||
      product.shop.deleted_at !== null
    ) {
      issues.push('Shop is not active');
    }

    if (
      !product.primaryCategory ||
      product.primaryCategory.status !== CategoryStatus.ACTIVE
    ) {
      issues.push('Product category is not active');
    }

    if (!product.shop?.city?.trim()) {
      issues.push('Shop city is missing');
    }

    return issues;
  }

  async preview(customerUserId: string, dto: CheckoutPreviewDto) {
    // Resolve authenticated User to Customer.
    const customer = await this.customerRepository.findOne({
      where: {
        user: { id: customerUserId },
      },
    });

    if (!customer) {
      throw new NotFoundException('Customer profile not found');
    }

    // Verify that the selected address belongs to this customer.
    const address = await this.addressRepository.findOne({
      where: {
        id: dto.addressId,
        customer: { id: customer.id },
      },
    });

    if (!address) {
      throw new NotFoundException('Selected delivery address was not found');
    }

    // Load active cart and all required product relations.
    const cart = await this.cartRepository.findOne({
      where: {
        customer: { id: customerUserId },
        status: CartStatus.ACTIVE,
      },
      relations: {
        items: {
          product: {
            seller: true,
            shop: true,
            primaryCategory: true,
          },
        },
      },
    });

    if (!cart || !cart.items?.length) {
      throw new BadRequestException('Your cart is empty');
    }
    // Prevent COD when cart contains any prepaid-only product.
    const prepaidOnlyItems = cart.items.filter(
      (cartItem) => cartItem.product?.is_prepaid_only === true,
    );

    if (dto.paymentMethod === 'COD' && prepaidOnlyItems.length > 0) {
      throw new BadRequestException({
        message:
          'Cash on Delivery is not available because your cart contains prepaid-only product(s). Please select Online Payment.',
        productIds: prepaidOnlyItems.map((item) => item.product!.id),
      });
    }
    // Verify selected shipping company is enabled and not soft-deleted.
    const shippingCompany = await this.shippingCompanyRepository.findOne({
      where: {
        id: dto.shippingCompanyId,
        isEnabled: true,
      },
    });

    if (!shippingCompany) {
      throw new BadRequestException('Selected shipping company is unavailable');
    }

    // Validate currently configured payment methods.
    const paymentConfig = await this.paymentsService.getAdminConfig();

    if (dto.paymentMethod === 'COD' && !paymentConfig.data.codEnabled) {
      throw new BadRequestException(
        'Cash on Delivery is currently unavailable',
      );
    }

    if (
      dto.paymentMethod === 'ONLINE' &&
      (!paymentConfig.data.onlinePaymentEnabled ||
        !paymentConfig.data.dummyPaymentModeEnabled)
    ) {
      throw new BadRequestException(
        'Online demo payment is currently unavailable',
      );
    }

    const items: Array<Record<string, any>> = [];
    const shopCharges = new Map<
      string,
      {
        shopId: string;
        shopName: string;
        originCity: string;
        deliveryFee: number;
      }
    >();

    let subtotal = 0;

    for (const cartItem of cart.items) {
      const product = cartItem.product;

      if (!product) {
        throw new BadRequestException(
          'A product in your cart is no longer available',
        );
      }

      const issues = this.validateProduct(product, cartItem.quantity);

      if (issues.length) {
        throw new BadRequestException({
          message: `Checkout validation failed for "${product.name}"`,
          productId: product.id,
          issues,
        });
      }

      const effectivePrice = this.getEffectivePrice(product);
      const lineTotal = this.toMoney(effectivePrice * cartItem.quantity);

      subtotal = this.toMoney(subtotal + lineTotal);

      const shop = product.shop;

      if (!shopCharges.has(shop.id)) {
        const sameCity =
          this.normalizeCity(shop.city!) === this.normalizeCity(address.city);

        const deliveryFee = Number(
          sameCity
            ? shippingCompany.sameCityCharge
            : shippingCompany.nationwideCharge,
        );

        if (!Number.isFinite(deliveryFee) || deliveryFee < 0) {
          throw new BadRequestException(
            `Invalid shipping charge for "${shippingCompany.companyName}"`,
          );
        }

        shopCharges.set(shop.id, {
          shopId: shop.id,
          shopName: shop.name,
          originCity: shop.city!,
          deliveryFee: this.toMoney(deliveryFee),
        });
      }

      items.push({
        cartItemId: cartItem.id,
        productId: product.id,
        productName: product.name,
        shopId: shop.id,
        shopName: shop.name,
        quantity: cartItem.quantity,
        unitPrice: effectivePrice,
        lineTotal,
      });
    }

    const deliveryFee = this.toMoney(
      [...shopCharges.values()].reduce(
        (total, shop) => total + shop.deliveryFee,
        0,
      ),
    );

    // Platform fee is applied once for this checkout preview.
    const platformSettings = await this.platformSettingsService.getSettings();

    const platformFee = Number(platformSettings.platformFee);

    if (!Number.isFinite(platformFee) || platformFee < 0) {
      throw new BadRequestException('Invalid platform fee configuration');
    }

    const total = this.toMoney(subtotal + deliveryFee + platformFee);

    return {
      message: 'Checkout validation successful',
      currency: 'PKR',

      customer: {
        customerId: customer.id,
        userId: customerUserId,
      },

      deliveryAddress: {
        id: address.id,
        fullName: address.full_name,
        phone: address.phone,
        addressLine: address.address_line,
        city: address.city,
        postalCode: address.postal_code,
      },

      shipping: {
        companyId: shippingCompany.id,
        companyName: shippingCompany.companyName,
        shops: [...shopCharges.values()],
        totalDeliveryFee: deliveryFee,
      },

      payment: {
        method: dto.paymentMethod,
        status: 'PENDING',
        mode: dto.paymentMethod === 'ONLINE' ? 'DEMO' : null,
      },

      items,

      summary: {
        subtotal,
        deliveryFee,
        platformFee,
        total,
      },

      validation: {
        isValid: true,
        issues: [],
      },

      orderCreated: false,
    };
  }
}
