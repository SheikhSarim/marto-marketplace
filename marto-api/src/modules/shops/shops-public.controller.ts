import { Controller, Get, Logger, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Auth } from '../auth/decorators/auth.decorator';
import { AuthType } from '../auth/enum/auth-type.enum';
import { ShopsService } from './shops.service';
import { PublicShopsQueryDto } from './dto/public-shops-query.dto';

@ApiTags('Public Shops')
@Auth(AuthType.None)
@Controller('shops')
export class ShopsPublicController {
  private readonly logger = new Logger(ShopsPublicController.name);

  constructor(private readonly shopsService: ShopsService) {}

  @Get()
  @ApiOperation({ summary: 'Get publicly visible storefronts', description: 'Returns active shops owned by approved sellers. Supports pagination, search, category filtering, featured filtering and sorting.' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String, description: 'Search shop name, city or category.' })
  @ApiQuery({ name: 'shopCategoryId', required: false, type: String, format: 'uuid' })
  @ApiQuery({ name: 'featured', required: false, type: Boolean })
  @ApiQuery({ name: 'sortBy', required: false, enum: ['shop.name', 'shop.city', 'shop.created_at', 'shop.is_featured'] })
  @ApiQuery({ name: 'sortOrder', required: false, enum: ['ASC', 'DESC'] })
  @ApiOkResponse({ description: 'Public storefront directory.', schema: { example: { success: true, data: [{ id: '750e8400-e29b-41d4-a716-446655440000', name: 'Marto Electronics', city: 'Karachi', logo_url: null, cover_image_url: null, is_featured: true, productCount: 12, shopCategory: { id: '650e8400-e29b-41d4-a716-446655440000', name: 'Electronics' } }], meta: { total: 1, page: 1, limit: 10, totalPages: 1, hasNextPage: false, hasPreviousPage: false } } } })
  @ApiBadRequestResponse({ description: 'Invalid query parameters.' })
  findAll(@Query() query: PublicShopsQueryDto) {
    this.logger.log('Public storefront directory requested.');
    return this.shopsService.findPublicShops(query);
  }

  @Get(':shopId')
  @ApiOperation({ summary: 'Get public storefront details' })
  @ApiParam({ name: 'shopId', type: String, format: 'uuid' })
  @ApiOkResponse({ description: 'Public storefront details retrieved.' })
  @ApiBadRequestResponse({ description: 'Invalid shop UUID.' })
  @ApiNotFoundResponse({ description: 'Storefront not found or not publicly active.' })
  findOne(@Param('shopId', new ParseUUIDPipe()) shopId: string) {
    return this.shopsService.findPublicShopById(shopId);
  }
}
