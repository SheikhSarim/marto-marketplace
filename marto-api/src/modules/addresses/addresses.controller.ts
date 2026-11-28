import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Req,
  UseGuards,
  ParseUUIDPipe,
  Logger,
} from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiBody,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from 'src/common/enums/user-roles.enum';

import { AddressesService } from './addresses.service';
import { CreateAddressDto } from './dto/create-address.dto';
import { UpdateAddressDto } from './dto/update-address.dto';

interface AuthenticatedRequest {
  user: {
    id: string;
  };
}

@ApiTags('Customer Addresses')
@ApiBearerAuth()
@Controller('addresses')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.CUSTOMER)
export class AddressesController {
  private readonly logger = new Logger(AddressesController.name);

  constructor(private readonly addressesService: AddressesService) {}

  private async execute<T>(
    action: string,
    userId: string,
    callback: () => Promise<T>,
  ): Promise<T> {
    try {
      this.logger.log(`${action} requested by user ${userId}`);

      const result = await callback();

      this.logger.log(`${action} completed for user ${userId}`);

      return result;
    } catch (error) {
      this.logger.error(
        `${action} failed for user ${userId}`,
        error instanceof Error ? error.stack : undefined,
      );

      throw error;
    }
  }

  @Get()
  @ApiResponse({
    status: 200,
    description: 'Saved addresses retrieved successfully.',
    content: {
      'application/json': {
        example: {
          id: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
          addresses: [
            {
              id: 'UUID',
              full_name: 'John Doe',
              phone: '+923001234567',
              address_line: 'House 123, Street 5, DHA Phase 6',
              city: 'Karachi',
              postal_code: '75500',
              is_default: true,
            },
            {
              id: 'UUID',
              full_name: 'John Doe',
              phone: '+923001234567',
              address_line: 'Flat 302, Block 7, Clifton',
              city: 'Karachi',
              postal_code: '75600',
              is_default: false,
            },
          ],
        },
      },
    },
  })
  @ApiOperation({
    summary: 'Get all saved addresses',
    description:
      'Retrieves all saved addresses belonging to the authenticated customer.',
  })
  @ApiResponse({
    status: 200,
    description: 'Saved addresses retrieved successfully.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Invalid or missing token.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Customer access only.',
  })
  findAll(@Req() req: AuthenticatedRequest) {
    return this.execute('Get saved addresses', req.user.id, () =>
      this.addressesService.findAll(req.user.id),
    );
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get a saved address by ID',
    description:
      'Retrieves a specific address belonging to the authenticated customer.',
  })
  @ApiParam({
    name: 'id',
    description: 'Address UUID',
    type: String,
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiResponse({ status: 200, description: 'Address retrieved successfully.' })
  @ApiResponse({ status: 400, description: 'Invalid address UUID.' })
  @ApiResponse({ status: 401, description: 'Unauthorized.' })
  @ApiResponse({ status: 404, description: 'Address not found.' })
  findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) addressId: string,
  ) {
    return this.execute('Get address details', req.user.id, () =>
      this.addressesService.findOne(req.user.id, addressId),
    );
  }

  @Post()
  @ApiOperation({
    summary: 'Add a new saved address',
    description: 'Creates a new address for the authenticated customer.',
  })
  @ApiBody({ type: CreateAddressDto })
  @ApiResponse({ status: 201, description: 'Address created successfully.' })
  @ApiResponse({ status: 400, description: 'Invalid address data.' })
  @ApiResponse({ status: 401, description: 'Unauthorized.' })
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateAddressDto) {
    return this.execute('Create address', req.user.id, () =>
      this.addressesService.create(req.user.id, dto),
    );
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Update a saved address',
    description:
      'Updates an existing address belonging to the authenticated customer.',
  })
  @ApiParam({
    name: 'id',
    description: 'Address UUID',
    type: String,
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiBody({ type: UpdateAddressDto })
  @ApiResponse({ status: 200, description: 'Address updated successfully.' })
  @ApiResponse({
    status: 400,
    description: 'Invalid address UUID or request data.',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized.' })
  @ApiResponse({ status: 404, description: 'Address not found.' })
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) addressId: string,
    @Body() dto: UpdateAddressDto,
  ) {
    return this.execute('Update address', req.user.id, () =>
      this.addressesService.update(req.user.id, addressId, dto),
    );
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Delete a saved address',
    description:
      'Deletes an existing address belonging to the authenticated customer.',
  })
  @ApiParam({
    name: 'id',
    description: 'Address UUID',
    type: String,
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiResponse({ status: 200, description: 'Address deleted successfully.' })
  @ApiResponse({ status: 400, description: 'Invalid address UUID.' })
  @ApiResponse({ status: 401, description: 'Unauthorized.' })
  @ApiResponse({ status: 404, description: 'Address not found.' })
  remove(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) addressId: string,
  ) {
    return this.execute('Delete address', req.user.id, () =>
      this.addressesService.remove(req.user.id, addressId),
    );
  }

  @Patch(':id/default')
  @ApiOperation({
    summary: 'Set an address as default',
    description:
      'Marks the selected address as the default address for the authenticated customer.',
  })
  @ApiParam({
    name: 'id',
    description: 'Address UUID',
    type: String,
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiResponse({
    status: 200,
    description: 'Default address updated successfully.',
  })
  @ApiResponse({ status: 400, description: 'Invalid address UUID.' })
  @ApiResponse({ status: 401, description: 'Unauthorized.' })
  @ApiResponse({ status: 404, description: 'Address not found.' })
  setDefault(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) addressId: string,
  ) {
    return this.execute('Set default address', req.user.id, () =>
      this.addressesService.setDefault(req.user.id, addressId),
    );
  }
}
