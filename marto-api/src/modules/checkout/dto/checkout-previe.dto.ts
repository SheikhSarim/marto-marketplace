
import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsUUID } from 'class-validator';

export class CheckoutPreviewDto {
  @ApiProperty({
    description: 'UUID of the customer delivery address.',
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsUUID()
  addressId!: string;

  @ApiProperty({
    description: 'UUID of the selected shipping company.',
    format: 'uuid',
    example: '660e8400-e29b-41d4-a716-446655440001',
  })
  @IsUUID()
  shippingCompanyId!: string;

  @ApiProperty({
    description: 'Selected checkout payment method.',
    enum: ['COD', 'ONLINE'],
    example: 'COD',
  })
  @IsIn(['COD', 'ONLINE'])
  paymentMethod!: 'COD' | 'ONLINE';
}
