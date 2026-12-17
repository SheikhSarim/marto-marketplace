import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class UpdateShippingCompanyStatusDto {
  @ApiProperty({
    example: true,
    description: 'Enable or disable the shipping company.',
  })
  @IsBoolean()
  isEnabled!: boolean;
}
