import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateAddressDto {
  @ApiProperty({
    description: 'Full name of the person receiving the delivery',
    example: 'Sara Ahmed',
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  full_name!: string;

  @ApiProperty({
    description: 'Contact phone number of the recipient',
    example: '+923001234567',
    maxLength: 30,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  phone!: string;

  @ApiProperty({
    description: 'Complete street address including house number and area',
    example: 'House 123, Street 5, Gulshan-e-Iqbal',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  address_line!: string;

  @ApiProperty({
    description: 'City where the delivery address is located',
    example: 'Karachi',
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  city!: string;

  @ApiPropertyOptional({
    type: String,
    description: 'Postal or ZIP code of the delivery location',
    example: '75300',
    nullable: true,
    maxLength: 20,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  postal_code?: string | null;

  @ApiPropertyOptional({
    description:
      'Whether this address should be set as the default shipping address',
    example: true,
    default: false,
    type: Boolean,
  })
  @IsOptional()
  @IsBoolean()
  is_default?: boolean;
}
