import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';

import { CartService } from './cart.service';
import { AddCartItemDto } from './dto/add-cart-item.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';
import { SyncCartDto } from './dto/sync-cart.dto';
import { CartResponseDto } from './dto/cart-response.dto';

import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../../common/enums/user-roles.enum';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

interface AuthenticatedRequest {
  user: {
    id: string;
  };
}

@ApiTags('Cart')
@ApiBearerAuth()
@Controller('cart')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.CUSTOMER)
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  @ApiOperation({
    summary: 'Get customer cart',
    description:
      'Returns the authenticated customer cart with current product pricing and item validation.',
  })
  @ApiOkResponse({
    description: 'Customer cart retrieved successfully.',
    type: CartResponseDto,
  })
  getCart(@Req() req: AuthenticatedRequest) {
    return this.cartService.getCart(req.user.id);
  }

  @Post('items')
  @ApiOperation({
    summary: 'Add product to cart',
    description:
      'Adds a product to the customer cart and returns the updated cart.',
  })
  @ApiBody({ type: AddCartItemDto })
  @ApiCreatedResponse({
    description: 'Product added and updated cart returned.',
    type: CartResponseDto,
  })
  addItem(@Req() req: AuthenticatedRequest, @Body() dto: AddCartItemDto) {
    return this.cartService.addItem(req.user.id, dto);
  }

  @Patch('items/:itemId')
  @ApiOperation({
    summary: 'Update cart item quantity',
    description:
      'Updates the selected cart item quantity and returns the updated cart.',
  })
  @ApiParam({
    name: 'itemId',
    description: 'UUID of the cart item.',
    format: 'uuid',
  })
  @ApiBody({ type: UpdateCartItemDto })
  @ApiOkResponse({
    description: 'Cart item updated and updated cart returned.',
    type: CartResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Cart item or product not found.',
  })
  updateItem(
    @Req() req: AuthenticatedRequest,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateCartItemDto,
  ) {
    return this.cartService.updateItem(req.user.id, itemId, dto);
  }

  @Delete('items/:itemId')
  @ApiOperation({
    summary: 'Remove cart item',
    description: 'Removes the selected item and returns the updated cart.',
  })
  @ApiParam({
    name: 'itemId',
    description: 'UUID of the cart item.',
    format: 'uuid',
  })
  @ApiOkResponse({
    description: 'Cart item removed and updated cart returned.',
    type: CartResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Cart item not found.',
  })
  removeItem(
    @Req() req: AuthenticatedRequest,
    @Param('itemId') itemId: string,
  ) {
    return this.cartService.removeItem(req.user.id, itemId);
  }

  @Delete()
  @ApiOperation({
    summary: 'Clear customer cart',
    description: 'Removes all cart items and returns the empty cart.',
  })
  @ApiOkResponse({
    description: 'Cart cleared successfully.',
    type: CartResponseDto,
  })
  clearCart(@Req() req: AuthenticatedRequest) {
    return this.cartService.clearCart(req.user.id);
  }

  @Post('sync')
  @ApiOperation({
    summary: 'Synchronize guest cart',
    description:
      'Merges guest cart items into the authenticated customer cart using the supplied sync ID for idempotency.',
  })
  @ApiBody({ type: SyncCartDto })
  @ApiCreatedResponse({
    description: 'Guest cart synchronized and updated cart returned.',
    type: CartResponseDto,
  })
  syncGuestCart(@Req() req: AuthenticatedRequest, @Body() dto: SyncCartDto) {
    return this.cartService.syncGuestCart(req.user.id, dto);
  }
}
