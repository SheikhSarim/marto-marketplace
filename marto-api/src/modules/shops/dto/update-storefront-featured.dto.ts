import { IsBoolean } from 'class-validator';

export class UpdateStorefrontFeaturedDto {
  @IsBoolean()
  is_featured!: boolean;
}
