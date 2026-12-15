import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';

import { CreatePlatformCategoryDto } from './dto/create-platform-category.dto';
import { UpdatePlatformCategoryDto } from './dto/update-platform-category.dto';
import { AdminCategoryQueryDto } from './dto/admin-category-query.dto';
import { UpdateCategoryStatusDto } from './dto/update-category-status.dto';
import { CategoriesService } from './categories.service';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import { UserRole } from '../../common/enums/user-roles.enum';
import { ProductCategoryScope } from '../../common/enums/product-category-scope.enum';
import type { UploadedImageFile } from '../../common/uploads/upload-file.type';

const categoryImageInterceptor = () =>
  FileInterceptor('image', {
    limits: {
      fileSize: 5 * 1024 * 1024,
    },
    fileFilter: (_req, file, callback) => {
      const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

      if (!allowedTypes.includes(file.mimetype)) {
        return callback(
          new BadRequestException(
            'Only JPEG, PNG, and WebP images are allowed.',
          ),
          false,
        );
      }

      callback(null, true);
    },
  });

@ApiTags('Admin Product Categories')
@ApiBearerAuth()
@Controller('admin/product-categories')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
export class CategoriesAdminController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a marketplace-wide platform category' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['name'],
      properties: {
        name: {
          type: 'string',
          example: 'Electronics',
        },
        description: {
          type: 'string',
          example: 'Electronic devices and accessories.',
        },
        parent_id: {
          type: 'string',
          format: 'uuid',
        },
        sort_order: {
          type: 'integer',
          example: 1,
        },
        image: {
          type: 'string',
          format: 'binary',
          description: 'Category image (JPEG, PNG, or WebP; max 5 MB).',
        },
      },
    },
  })
  @UseInterceptors(categoryImageInterceptor())
  create(
    @Body() dto: CreatePlatformCategoryDto,
    @UploadedFile() file?: UploadedImageFile,
  ) {
    return this.categoriesService.createPlatformCategory(dto, file);
  }

  @Get()
  @ApiOperation({
    summary: 'List all platform and seller-owned product categories',
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    example: 'Fashion',
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: ['sort_order', 'name', 'created_at', 'updated_at'],
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: ['ASC', 'DESC'],
  })
  findAll(@Query() query: AdminCategoryQueryDto) {
    return this.categoriesService.findAdminCategories(query);
  }

  @Get('platform-categories')
  @ApiOperation({
    summary: 'List only marketplace-wide PLATFORM categories',
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    example: 'Fashion',
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: ['sort_order', 'name', 'created_at', 'updated_at'],
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: ['ASC', 'DESC'],
  })
  findPlatformCategories(@Query() query: AdminCategoryQueryDto) {
    return this.categoriesService.findAdminCategories({
      ...query,
      scope: ProductCategoryScope.PLATFORM,
    });
  }

  @Get('seller-categories')
  @ApiOperation({
    summary: 'List only seller-owned SHOP categories for moderation',
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    example: 'Clothing',
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: ['sort_order', 'name', 'created_at', 'updated_at'],
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: ['ASC', 'DESC'],
  })
  findSellerCategories(@Query() query: AdminCategoryQueryDto) {
    return this.categoriesService.findAdminCategories({
      ...query,
      scope: ProductCategoryScope.SHOP,
    });
  }

  @Delete('seller-categories/:id')
  @ApiOperation({
    summary: 'Remove a seller-owned category as a moderation action',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  removeSellerCategory(@Param('id', ParseUUIDPipe) id: string) {
    return this.categoriesService.moderateRemoveShopCategory(id);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get a product category (platform or seller-owned)',
  })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.categoriesService.findAdminCategory(id);
  }

  @Patch(':id')
  @ApiOperation({
    summary:
      'Update a platform category; seller category content is not editable by admin',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        name: {
          type: 'string',
          example: 'Electronics',
        },
        description: {
          type: 'string',
          example: 'Electronic devices and accessories.',
        },
        parent_id: {
          type: 'string',
          format: 'uuid',
        },
        sort_order: {
          type: 'integer',
          example: 1,
        },
        image: {
          type: 'string',
          format: 'binary',
          description: 'New category image (max 5 MB).',
        },
        remove_image: {
          type: 'boolean',
          example: true,
          description: 'Set true to remove the existing category image.',
        },
      },
    },
  })
  @UseInterceptors(categoryImageInterceptor())
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePlatformCategoryDto,
    @UploadedFile() file?: UploadedImageFile,
  ) {
    return this.categoriesService.updatePlatformCategory(id, dto, file);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Change platform category status' })
  @ApiBody({ type: UpdateCategoryStatusDto })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCategoryStatusDto,
  ) {
    return this.categoriesService.updatePlatformCategoryStatus(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft-remove a platform category' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.categoriesService.removePlatformCategory(id);
  }

  @Patch('seller-categories/:id/status')
  @ApiOperation({ summary: 'Moderate a seller-owned category by disabling it' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateSellerCategoryStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCategoryStatusDto,
  ) {
    return this.categoriesService.moderateShopCategoryStatus(id, dto);
  }
}
