import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class RemoveSellerDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason!: string;
}
