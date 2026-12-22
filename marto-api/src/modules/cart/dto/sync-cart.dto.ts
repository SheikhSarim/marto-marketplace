
import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class GuestCartItemDto {
  @ApiProperty({
    description: 'UUID of the product in the guest cart.',
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  @IsUUID()
  productId!: string;

  @ApiProperty({
    description: 'Requested product quantity. Minimum quantity is 1.',
    example: 2,
    type: Number,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  quantity!: number;
}

export class SyncCartDto {
  @ApiProperty({
    description: 'Unique UUID identifying this guest cart synchronization request.',
    example: '770e8400-e29b-41d4-a716-446655440002',
    format: 'uuid',
  })
  @IsUUID()
  syncId!: string;

  @ApiProperty({
    description: 'Guest cart items to synchronize with the authenticated customer cart.',
    type: [GuestCartItemDto],
    example: [
      {
        productId: '550e8400-e29b-41d4-a716-446655440000',
        quantity: 2,
      },
      {
        productId: '660e8400-e29b-41d4-a716-446655440001',
        quantity: 1,
      },
    ],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GuestCartItemDto)
  items!: GuestCartItemDto[];
}
