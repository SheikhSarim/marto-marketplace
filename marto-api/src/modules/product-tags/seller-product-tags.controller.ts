
import {
  Controller,
  Get,
  Logger,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';

import { ProductTagsService } from './product-tags.service';

import { UserRole } from '../../common/enums/user-roles.enum';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@ApiTags('Seller Product Tags')
@ApiBearerAuth()
@Controller('seller/product-tags')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SELLER)
export class SellerProductTagsController {
  private readonly logger = new Logger(
    SellerProductTagsController.name,
  );

  constructor(
    private readonly productTagsService: ProductTagsService,
  ) {}

  @Get('categories/:categoryId/available')
  @ApiOperation({
    summary: 'Get available product tags for a selected category',
    description:
      'Returns up to 12 active global product tags assigned to the selected active platform category. The seller can select up to 5 tags.',
  })
  @ApiParam({
    name: 'categoryId',
    description: 'UUID of the selected platform category.',
    format: 'uuid',
  })
  @ApiNotFoundResponse({
    description: 'Active platform category not found.',
  })
  findAvailableTags(
    @Param('categoryId', ParseUUIDPipe) categoryId: string,
  ) {
    this.logger.log(
      `Fetching available product tags for category: ${categoryId}`,
    );

    return this.productTagsService.findAvailableTagsForSeller(
      categoryId,
    );
  }
}
