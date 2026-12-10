import {
  Body,
  Controller,
  Get,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';

import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { ProductTagsService } from './product-tags.service';

import { CreateProductTagDto } from './dto/create-product-tag.dto';
import { CreateBulkProductTagsDto } from './dto/create-bulk-product-tags.dto';
import { UpdateProductTagDto } from './dto/update-product-tag.dto';
import { UpdateProductTagStatusDto } from './dto/update-product-tag-status.dto';

import { ProductTagStatus } from '../../common/enums/product-tag-status.enum';
import { UserRole } from '../../common/enums/user-roles.enum';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UpdateCategoryProductTagsDto } from './dto/update-category-product-tags.dto';

@ApiTags('Admin Product Tags')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'Unauthorized. Valid JWT token required.',
})
@ApiForbiddenResponse({
  description: 'Forbidden. Super Admin access required.',
})
@Controller('admin/product-tags')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
export class ProductTagsController {
  private readonly logger = new Logger(ProductTagsController.name);

  constructor(private readonly productTagsService: ProductTagsService) {}

  @Post('bulk')
  @ApiOperation({
    summary: 'Create multiple global product tags',
    description:
      'Creates multiple product tags in a single request. Maximum 100 tags per request.',
  })
  @ApiBody({ type: CreateBulkProductTagsDto })
  @ApiBadRequestResponse({
    description: 'Invalid request body or validation failed.',
  })
  createBulk(@Body() dto: CreateBulkProductTagsDto) {
    this.logger.log('Creating multiple global product tags.');
    return this.productTagsService.createBulk(dto);
  }

  @Post()
  @ApiOperation({
    summary: 'Create a global product tag',
    description:
      'Creates a single global product tag. Slug is generated automatically.',
  })
  @ApiBody({ type: CreateProductTagDto })
  @ApiBadRequestResponse({ description: 'Invalid tag name.' })
  create(@Body() dto: CreateProductTagDto) {
    this.logger.log('Creating global product tag.');
    return this.productTagsService.create(dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Get all global product tags',
    description:
      'Returns global product tags. Can optionally filter by status.',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ProductTagStatus,
    description: 'Filter product tags by their current status.',
    example: ProductTagStatus.ACTIVE,
  })
  findAll(@Query('status') status?: ProductTagStatus) {
    this.logger.log('Fetching global product tags.');
    return this.productTagsService.findAll(status);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get a global product tag by ID',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID of the product tag.',
    type: String,
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiNotFoundResponse({ description: 'Product tag not found.' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    this.logger.log(`Fetching product tag: ${id}`);
    return this.productTagsService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Update a global product tag',
    description:
      'Updates the name of an existing product tag. Slug is regenerated automatically.',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID of the product tag.',
    type: String,
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiBody({ type: UpdateProductTagDto })
  @ApiBadRequestResponse({ description: 'Invalid request body or UUID.' })
  @ApiNotFoundResponse({ description: 'Product tag not found.' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductTagDto,
  ) {
    this.logger.log(`Updating product tag: ${id}`);
    return this.productTagsService.update(id, dto);
  }

  @Patch(':id/status')
  @ApiOperation({
    summary: 'Update global product tag status',
    description: 'Changes a product tag status to ACTIVE, DISABLED or REMOVED.',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID of the product tag.',
    type: String,
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiBody({ type: UpdateProductTagStatusDto })
  @ApiBadRequestResponse({ description: 'Invalid status or UUID.' })
  @ApiNotFoundResponse({ description: 'Product tag not found.' })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductTagStatusDto,
  ) {
    this.logger.log(`Updating product tag status: ${id}`);
    return this.productTagsService.updateStatus(id, dto);
  }

  @Get('categories/:categoryId/assignments')
  @ApiOperation({
    summary: 'Get product tags assigned to a platform category',
    description:
      'Returns all global product tags currently assigned to the specified platform category.',
  })
  @ApiParam({
    name: 'categoryId',
    description: 'UUID of the platform category.',
    format: 'uuid',
  })
  findCategoryAssignments(
    @Param('categoryId', ParseUUIDPipe) categoryId: string,
  ) {
    this.logger.log(
      `Fetching product tag assignments for category: ${categoryId}`,
    );

    return this.productTagsService.findCategoryAssignments(categoryId);
  }

  @Put('categories/:categoryId/assignments')
  @ApiOperation({
    summary: 'Assign multiple product tags to a platform category',
    description:
      'Replaces the category tag assignments with the supplied tag IDs. Send an empty array to remove all assignments.',
  })
  @ApiParam({
    name: 'categoryId',
    description: 'UUID of the platform category.',
    format: 'uuid',
  })
  @ApiBody({ type: UpdateCategoryProductTagsDto })
  updateCategoryAssignments(
    @Param('categoryId', ParseUUIDPipe) categoryId: string,
    @Body() dto: UpdateCategoryProductTagsDto,
  ) {
    this.logger.log(
      `Updating product tag assignments for category: ${categoryId}`,
    );

    return this.productTagsService.updateCategoryAssignments(categoryId, dto);
  }
}
