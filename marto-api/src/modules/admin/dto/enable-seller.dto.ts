import { IsOptional, IsString, MaxLength } from 'class-validator';

export class EnableSellerDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}