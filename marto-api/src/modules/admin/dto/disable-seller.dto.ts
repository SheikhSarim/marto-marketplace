import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class DisableSellerDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason!: string;
}