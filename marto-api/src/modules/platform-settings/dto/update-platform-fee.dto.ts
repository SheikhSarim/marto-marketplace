import { IsInt, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdatePlatformFeeDto {
  @ApiProperty({
    example: 10,
    description: 'Fixed platform fee in PKR',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  platformFee!: number;
}
