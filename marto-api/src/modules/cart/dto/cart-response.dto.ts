import { ApiProperty } from '@nestjs/swagger';

export class CartItemValidationResponseDto {
  @ApiProperty({
    example: true,
    description: 'Whether the cart item is currently eligible for checkout.',
  })
  isValid!: boolean;

  @ApiProperty({
    example: [],
    type: [String],
    description: 'Validation issues for this cart item.',
  })
  issues!: string[];
}

export class CartProductResponseDto {
  @ApiProperty({
    description:
      'Product entity with its loaded images, shop, seller and primary category relations.',
    type: 'object',
    additionalProperties: true,
    example: {
      id: '550e8400-e29b-41d4-a716-446655440000',
      name: 'Wireless Headphones',
      price: '3500.00',
      stock_quantity: 10,
      status: 'ACTIVE',
    },
  })
  product!: Record<string, any>;
}

export class CartItemResponseDto {
  @ApiProperty({
    example: '660e8400-e29b-41d4-a716-446655440001',
  })
  id!: string;

  @ApiProperty({
    example: 2,
    minimum: 1,
  })
  quantity!: number;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Product details and loaded relations.',
  })
  product!: Record<string, any>;

  @ApiProperty({
    example: 3200,
    nullable: true,
    description: 'Current effective product price after applicable discount.',
  })
  effectivePrice!: number | null;

  @ApiProperty({
    example: 6400,
    nullable: true,
    description: 'Effective price multiplied by quantity.',
  })
  lineTotal!: number | null;

  @ApiProperty({
    type: CartItemValidationResponseDto,
  })
  validation!: CartItemValidationResponseDto;
}

export class CartResponseDto {
  @ApiProperty({
    example: '770e8400-e29b-41d4-a716-446655440002',
  })
  id!: string;

  @ApiProperty({
    example: 'ACTIVE',
  })
  status!: string;

  @ApiProperty({
    type: [CartItemResponseDto],
  })
  items!: CartItemResponseDto[];
}
