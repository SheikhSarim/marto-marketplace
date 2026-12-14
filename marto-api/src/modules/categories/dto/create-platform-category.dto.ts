
import { OmitType } from '@nestjs/swagger';
import { CreateCategoryDto } from './create-category.dto';

export class CreatePlatformCategoryDto extends OmitType(
  CreateCategoryDto,
  ['image_url'] as const,
) {}
