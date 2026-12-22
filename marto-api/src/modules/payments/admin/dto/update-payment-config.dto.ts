import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class UpdatePaymentConfigDto {
  @ApiPropertyOptional({ example: true, description: 'Enable or disable Cash on Delivery.' })
  @IsOptional()
  @IsBoolean()
  codEnabled?: boolean;

  @ApiPropertyOptional({ example: true, description: 'Enable or disable the online payment option.' })
  @IsOptional()
  @IsBoolean()
  onlinePaymentEnabled?: boolean;

  @ApiPropertyOptional({ example: true, description: 'Allow simulated demo online payments.' })
  @IsOptional()
  @IsBoolean()
  dummyPaymentModeEnabled?: boolean;
}
