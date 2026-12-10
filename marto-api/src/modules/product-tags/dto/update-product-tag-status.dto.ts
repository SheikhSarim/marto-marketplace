import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';

import { ProductTagStatus } from '../../../common/enums/product-tag-status.enum';

export class UpdateProductTagStatusDto {
  @ApiProperty({
    description: 'New status of the product tag.',
    enum: ProductTagStatus,
    example: ProductTagStatus.ACTIVE,
  })
  @IsEnum(ProductTagStatus)
  status!: ProductTagStatus;
}