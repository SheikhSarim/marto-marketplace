
import {
  IsEmail,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateShippingCompanyDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  companyName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  contactName!: string;

  @IsEmail()
  @MaxLength(255)
  contactEmail!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  sameCityCharge!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  nationwideCharge!: number;
}
