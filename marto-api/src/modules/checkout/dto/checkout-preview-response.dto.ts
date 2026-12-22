import { ApiProperty } from '@nestjs/swagger';

export class CheckoutCustomerResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  customerId!: string;

  @ApiProperty({ example: '660e8400-e29b-41d4-a716-446655440001' })
  userId!: string;
}

export class CheckoutDeliveryAddressResponseDto {
  @ApiProperty({ example: '770e8400-e29b-41d4-a716-446655440002' })
  id!: string;

  @ApiProperty({ example: 'John Doe' })
  fullName!: string;

  @ApiProperty({ example: '03001234567' })
  phone!: string;

  @ApiProperty({ example: 'House 123, Street 5' })
  addressLine!: string;

  @ApiProperty({ example: 'Karachi' })
  city!: string;

  @ApiProperty({ example: '75500', nullable: true })
  postalCode!: string | null;
}

export class CheckoutShopShippingResponseDto {
  @ApiProperty({ example: '880e8400-e29b-41d4-a716-446655440003' })
  shopId!: string;

  @ApiProperty({ example: 'Electro World' })
  shopName!: string;

  @ApiProperty({ example: 'Lahore' })
  originCity!: string;

  @ApiProperty({ example: 250 })
  deliveryFee!: number;
}

export class CheckoutShippingResponseDto {
  @ApiProperty({ example: '990e8400-e29b-41d4-a716-446655440004' })
  companyId!: string;

  @ApiProperty({ example: 'M&P Express' })
  companyName!: string;

  @ApiProperty({
    type: [CheckoutShopShippingResponseDto],
  })
  shops!: CheckoutShopShippingResponseDto[];

  @ApiProperty({ example: 500 })
  totalDeliveryFee!: number;
}

export class CheckoutPaymentResponseDto {
  @ApiProperty({ enum: ['COD', 'ONLINE'], example: 'ONLINE' })
  method!: 'COD' | 'ONLINE';

  @ApiProperty({ example: 'PENDING' })
  status!: string;

  @ApiProperty({
    example: 'DEMO',
    nullable: true,
    enum: ['DEMO', null],
  })
  mode!: 'DEMO' | null;
}

export class CheckoutItemResponseDto {
  @ApiProperty({ example: 'a10e8400-e29b-41d4-a716-446655440005' })
  cartItemId!: string;

  @ApiProperty({ example: 'b20e8400-e29b-41d4-a716-446655440006' })
  productId!: string;

  @ApiProperty({ example: 'Wireless Headphones' })
  productName!: string;

  @ApiProperty({ example: '880e8400-e29b-41d4-a716-446655440003' })
  shopId!: string;

  @ApiProperty({ example: 'Electro World' })
  shopName!: string;

  @ApiProperty({ example: 2 })
  quantity!: number;

  @ApiProperty({ example: 1500 })
  unitPrice!: number;

  @ApiProperty({ example: 3000 })
  lineTotal!: number;
}

export class CheckoutSummaryResponseDto {
  @ApiProperty({ example: 3000 })
  subtotal!: number;

  @ApiProperty({ example: 500 })
  deliveryFee!: number;

  @ApiProperty({ example: 10 })
  platformFee!: number;

  @ApiProperty({ example: 3510 })
  total!: number;
}

export class CheckoutPreviewResponseDto {
  @ApiProperty({ example: 'Checkout validation successful' })
  message!: string;

  @ApiProperty({ example: 'PKR' })
  currency!: string;

  @ApiProperty({ type: CheckoutCustomerResponseDto })
  customer!: CheckoutCustomerResponseDto;

  @ApiProperty({ type: CheckoutDeliveryAddressResponseDto })
  deliveryAddress!: CheckoutDeliveryAddressResponseDto;

  @ApiProperty({ type: CheckoutShippingResponseDto })
  shipping!: CheckoutShippingResponseDto;

  @ApiProperty({ type: CheckoutPaymentResponseDto })
  payment!: CheckoutPaymentResponseDto;

  @ApiProperty({ type: [CheckoutItemResponseDto] })
  items!: CheckoutItemResponseDto[];

  @ApiProperty({ type: CheckoutSummaryResponseDto })
  summary!: CheckoutSummaryResponseDto;

  @ApiProperty({
    description: 'Checkout validation result.',
    example: {
      isValid: true,
      issues: [],
    },
  })
  validation!: {
    isValid: boolean;
    issues: string[];
  };

  @ApiProperty({
    example: false,
    description:
      'Indicates whether an order was created. Always false for preview.',
  })
  orderCreated!: boolean;
}
