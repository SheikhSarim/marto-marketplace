import { Body, Controller, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../../common/enums/user-roles.enum';
import { ShopsService } from './shops.service';
import { UpdateStorefrontFeaturedDto } from './dto/update-storefront-featured.dto';

@ApiTags('Admin Storefront Content')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
@Controller('admin/storefronts')
export class ShopsStorefrontAdminController {
  constructor(private readonly shopsService: ShopsService) {}

  @Patch(':shopId/featured')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Feature or unfeature a public storefront', description: 'Controls whether an otherwise publicly eligible storefront appears in featured storefront sections.' })
  @ApiParam({ name: 'shopId', type: String, format: 'uuid' })
  @ApiBody({ type: UpdateStorefrontFeaturedDto, examples: { feature: { value: { is_featured: true } }, unfeature: { value: { is_featured: false } } } })
  @ApiResponse({ status: 200, description: 'Featured storefront setting updated.' })
  @ApiResponse({ status: 404, description: 'Shop not found.' })
  updateFeatured(@Param('shopId', new ParseUUIDPipe()) shopId: string, @Body() dto: UpdateStorefrontFeaturedDto) {
    return this.shopsService.updateStorefrontFeatured(shopId, dto.is_featured);
  }
}
