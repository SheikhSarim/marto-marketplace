import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';

import { CheckoutService } from './checkout.service';
import { CheckoutPreviewDto } from './dto/checkout-previe.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../../common/enums/user-roles.enum';
import { ApiBody, ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { CheckoutPreviewResponseDto } from './dto/checkout-preview-response.dto';

interface AuthenticatedRequest {
  user: {
    id: string;
  };
}

@Controller('checkout')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.CUSTOMER)
export class CheckoutController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Post('preview')
  @ApiOperation({
    summary: 'Preview checkout',
    description:
      'Validates cart, delivery address, shipping and payment configuration without creating an order.',
  })
  @ApiBody({ type: CheckoutPreviewDto })
  @ApiOkResponse({
    description: 'Checkout preview generated successfully.',
    type: CheckoutPreviewResponseDto,
  })
  preview(@Req() req: AuthenticatedRequest, @Body() dto: CheckoutPreviewDto) {
    return this.checkoutService.preview(req.user.id, dto);
  }
}
