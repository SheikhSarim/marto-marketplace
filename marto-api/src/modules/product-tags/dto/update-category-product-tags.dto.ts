
import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsUUID,
} from 'class-validator';

export class UpdateCategoryProductTagsDto {
  @ApiProperty({
    description:
      'List of global product tag UUIDs to assign to this platform category. Sending an empty array removes all assignments.',
    type: [String],
    maxItems: 100,
    example: [
      '550e8400-e29b-41d4-a716-446655440000',
      '650e8400-e29b-41d4-a716-446655440000',
    ],
  })
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  tagIds!: string[];
}
