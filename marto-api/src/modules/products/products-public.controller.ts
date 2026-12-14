import {
  Controller,
  DefaultValuePipe,
  Get,
  Logger,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';

import { ProductsService } from './products.service';
import { ProductQueryDto } from './dto/product-query.dto';
import { Auth } from '../auth/decorators/auth.decorator';
import { AuthType } from '../auth/enum/auth-type.enum';

@ApiTags('Public Products')
@Auth(AuthType.None)
@Controller('products')
export class ProductsPublicController {
  private readonly logger = new Logger(ProductsPublicController.name);

  constructor(private readonly productsService: ProductsService) {}

  @Get(':id/similar')
  @ApiOperation({
    summary: 'Get similar public products',
    description:
      'Returns publicly visible products from the same category, ranked by the number of shared active product tags. Falls back to popular products when the current product has no active tags.',
  })
  @ApiParam({
    name: 'id',
    description: 'Product UUID',
    type: String,
    format: 'uuid',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 10,
    description: 'Maximum number of similar products (1–20). Default: 10.',
  })
  @ApiOkResponse({
    description: 'Similar products retrieved successfully.',
  })
  @ApiBadRequestResponse({
    description: 'Invalid product UUID or limit.',
  })
  @ApiNotFoundResponse({
    description: 'Product not found or not publicly available.',
  })
  findSimilar(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ) {
    this.logger.log(`Fetching similar products for product: ${id}`);

    return this.productsService.findSimilarPublicProducts(id, limit);
  }

  @Get()
  @ApiOperation({
    summary: 'Browse public products',
    description:
      'Returns paginated products from approved sellers and active shops. Supports keyword search across product name, brand, description, category and assigned tags, along with category filtering, availability, price range, tag filtering and sorting.',
  })
  @ApiOkResponse({
    description: 'Paginated products retrieved successfully.',
  })
  @ApiBadRequestResponse({
    description: 'Invalid query parameters.',
  })
  findAll(@Query() query: ProductQueryDto) {
    this.logger.log('Fetching public products');

    return this.productsService.findPublicProducts(query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get public product details',
    description: 'Returns details of a publicly visible product.',
  })
  @ApiParam({
    name: 'id',
    description: 'Product UUID',
    type: String,
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiOkResponse({
    description: 'Product details retrieved successfully.',
  })
  @ApiBadRequestResponse({
    description: 'Invalid product UUID.',
  })
  @ApiNotFoundResponse({
    description: 'Product not found or not publicly available.',
  })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    this.logger.log(`Fetching public product: ${id}`);

    return this.productsService.findPublicProduct(id);
  }
}
