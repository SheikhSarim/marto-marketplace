import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Body,
  Query,
  Req,
  UseGuards,
  Logger,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiBody,
  ApiParam,
} from '@nestjs/swagger';

import { ProductsService } from './products.service';
import { ProductQueryDto } from './dto/product-query.dto';
import { UpdateAdminProductStatusDto } from './dto/update-admin-product-status.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../../common/enums/user-roles.enum';

@ApiTags('Admin Products')
@ApiBearerAuth()
@Controller('admin/products')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
export class ProductsAdminController {
  private readonly logger = new Logger(ProductsAdminController.name);

  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all marketplace products' })
  findAll(@Query() query: ProductQueryDto) {
    this.logger.log('Admin requested marketplace products');

    return this.productsService.findAdminProducts(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get product details for admin' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    this.logger.log(`Admin requested product details: ${id}`);

    return this.productsService.findAdminProduct(id);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update product status as admin' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: UpdateAdminProductStatusDto })
  updateStatus(
    @Req() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAdminProductStatusDto,
  ) {
    this.logger.log(
      `Admin ${req.user.id} updating product ${id} status to ${dto.status}`,
    );

    return this.productsService.updateAdminProductStatus(req.user.id, id, dto);
  }

  @Patch(':id/restore')
  @ApiOperation({
    summary: 'Restore a removed product and move it to draft',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  restoreProduct(@Param('id', ParseUUIDPipe) id: string) {
    this.logger.log(`Admin restoring removed product: ${id}`);

    return this.productsService.restoreAdminProduct(id);
  }
}
