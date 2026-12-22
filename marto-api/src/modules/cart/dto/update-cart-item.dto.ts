
import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';

export class UpdateCartItemDto {
  @ApiProperty({
    description: 'Updated product quantity. Minimum quantity is 1.',
    example: 3,
    type: Number,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  quantity!: number;
}
