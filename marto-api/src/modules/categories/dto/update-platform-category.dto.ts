import { Transform } from 'class-transformer';
import { PartialType } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';
import { CreatePlatformCategoryDto } from './create-platform-category.dto';

export class UpdatePlatformCategoryDto extends PartialType(
  CreatePlatformCategoryDto,
) {
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;

    const normalized = value.toLowerCase().trim();

    if (normalized === 'true') return true;
    if (normalized === 'false') return false;

    return value;
  })
  @IsBoolean()
  remove_image?: boolean;
}
