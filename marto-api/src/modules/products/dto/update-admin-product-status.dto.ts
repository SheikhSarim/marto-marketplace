import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { ProductStatus } from '../../../common/enums/product-status.enum';

export class UpdateAdminProductStatusDto {
  @ApiProperty({
    enum: [
      ProductStatus.ACTIVE,
      ProductStatus.DISABLED,
      ProductStatus.REMOVED,
    ],
  })
  @IsIn([
    ProductStatus.ACTIVE,
    ProductStatus.DISABLED,
    ProductStatus.REMOVED,
  ])
  status!: ProductStatus.ACTIVE | ProductStatus.DISABLED | ProductStatus.REMOVED;
}