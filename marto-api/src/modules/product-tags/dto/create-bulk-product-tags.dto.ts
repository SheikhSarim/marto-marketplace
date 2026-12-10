import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

import { CreateProductTagDto } from './create-product-tag.dto';

export class CreateBulkProductTagsDto {
  @ApiProperty({
    description: 'List of product tags to create. Maximum 100 tags per request.',
    type: [CreateProductTagDto],
    minItems: 1,
    maxItems: 100,
    example: [
      { name: 'Gaming' },
      { name: 'Business' },
      { name: 'Student' },
      { name: 'Premium' },
    ],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => CreateProductTagDto)
  tags!: CreateProductTagDto[];
}