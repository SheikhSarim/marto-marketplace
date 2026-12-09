import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Body,
  UseGuards,
  Query,
  Logger,
  ParseFilePipe,
  UploadedFile,
  MaxFileSizeValidator,
  FileTypeValidator,
  UseInterceptors,
  Delete,
} from '@nestjs/common';

import {
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiBody,
  ApiBearerAuth,
  ApiQuery,
  ApiConsumes,
} from '@nestjs/swagger';

import type { UploadedImageFile } from 'src/common/uploads/upload-file.type';

import { AdminService } from './admin.service';

import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../../common/enums/user-roles.enum';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

import { RejectSellerDto } from './dto/reject-seller.dto';
import { AdminSellersQueryDto } from './dto/admin-sellers-query.dto';

import { SellerStatus } from '../../common/enums/seller-status.enum';
import { UpdateAdminShopStatusDto } from './dto/update-shop-status-byadmin.dto';
import { AdminShopsQueryDto } from './dto/admin-shops-query.dto';
import { ShopStatus } from 'src/common/enums/shop-status.enum';
import { DisableSellerDto } from './dto/disable-seller.dto';
import { EnableSellerDto } from './dto/enable-seller.dto';
import { RemoveSellerDto } from './dto/remove-seller.dto';
import { AdminCustomersQueryDto } from './dto/admin-customers-query.dto';
import { UserStatus } from 'src/common/enums/user-status.enum';
import { FileInterceptor } from '@nestjs/platform-express';
import { UpdateCustomerStatusDto } from './dto/update-customer.status..dto';

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
@Controller('admin')
export class AdminController {
  private readonly logger = new Logger(AdminController.name);

  constructor(private readonly adminService: AdminService) {}

  // GET ALL SELLER APPLICATIONS
  @Get('sellers')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get seller applications',
    description:
      'Retrieves seller applications with associated user and shop details. Supports pagination, search, status filtering, and sorting. Accessible only to Super Admin.',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    example: 1,
    description: 'Page number (default: 1).',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 10,
    description: 'Number of records per page (default: 10).',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    example: 'Marto',
    description:
      'Search by business name, business email, seller name, or seller email.',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: SellerStatus,
    description: 'Filter seller applications by status.',
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: [
      'seller.created_at',
      'seller.business_name',
      'seller.business_email',
      'seller.status',
    ],
    example: 'seller.created_at',
    description: 'Field used to sort the results.',
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: ['ASC', 'DESC'],
    example: 'DESC',
    description: 'Sorting direction (default: DESC).',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Seller applications retrieved successfully.',
    schema: {
      example: {
        success: true,
        data: [
          {
            id: '550e8400-e29b-41d4-a716-446655440000',
            business_name: 'Marto Electronics',
            business_email: 'business@example.com',
            city: 'Karachi',
            status: 'PENDING',
            approved: false,
            rejection_reason: null,
            created_at: '2026-10-20T10:30:00.000Z',
            user: {
              id: '650e8400-e29b-41d4-a716-446655440000',
              name: 'Ali Khan',
              email: 'ali@example.com',
              email_verified: true,
            },
            shops: [
              {
                id: '750e8400-e29b-41d4-a716-446655440000',
                name: 'Marto Electronics Store',
                status: 'DISABLED',
              },
            ],
          },
        ],
        meta: {
          total: 24,
          page: 1,
          limit: 10,
          totalPages: 3,
          hasNextPage: true,
          hasPreviousPage: false,
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid pagination, sorting, or status query parameters.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication token is missing or invalid.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Only Super Admin can access seller applications.',
  })
  listSellers(@Query() query: AdminSellersQueryDto) {
    return this.adminService.listSellers(query);
  }
  // GET SELLER DETAILS
  @Get('sellers/:sellerId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get seller details',
    description:
      'Retrieves complete available seller business information, applicant details, and associated shops. Accessible only to Super Admin.',
  })
  @ApiParam({
    name: 'sellerId',
    description: 'UUID of the seller.',
    type: String,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Seller details retrieved successfully.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid seller UUID.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication token is missing or invalid.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Only Super Admin can access seller details.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Seller not found.',
  })
  async getSellerDetails(
    @Param('sellerId', new ParseUUIDPipe()) sellerId: string,
  ) {
    this.logger.log(`Admin requested details for seller ${sellerId}.`);

    return this.adminService.getSellerDetails(sellerId);
  }
  // APPROVE SELLER APPLICATION
  @Patch(':sellerId/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Approve seller application',
    description:
      'Approves a pending seller application, activates all associated shops, updates the seller status to APPROVED, and triggers an approval notification email after the database transaction commits.',
  })
  @ApiParam({
    name: 'sellerId',
    description: 'UUID of the seller application to approve.',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: String,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Seller application approved and associated shops activated.',
    schema: {
      example: {
        success: true,
        message: 'Seller application approved and shop activated successfully.',
        data: {
          seller: {
            id: '550e8400-e29b-41d4-a716-446655440000',
            business_name: 'Marto Electronics',
            status: 'APPROVED',
            approved: true,
          },
          shops: [
            {
              id: '750e8400-e29b-41d4-a716-446655440000',
              name: 'Marto Electronics Store',
              status: 'ACTIVE',
            },
          ],
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid seller UUID.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication token is missing or invalid.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Only Super Admin can approve seller applications.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Seller application not found.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Seller application is not pending or has no associated shop.',
  })
  async approveApplication(
    @Param('sellerId', new ParseUUIDPipe()) sellerId: string,
  ) {
    return this.adminService.approveApplication(sellerId);
  }

  // REJECT SELLER APPLICATION
  @Patch(':sellerId/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Reject seller application',
    description:
      'Rejects a pending seller application, saves the rejection reason, updates the seller status to REJECTED, and triggers a rejection notification email after the database transaction commits.',
  })
  @ApiParam({
    name: 'sellerId',
    description: 'UUID of the seller application to reject.',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: String,
  })
  @ApiBody({
    type: RejectSellerDto,
    description: 'Reason for rejecting the seller application.',
    examples: {
      incompleteDocuments: {
        summary: 'Incomplete business documents',
        value: {
          reason: 'Your business registration documents are incomplete.',
        },
      },
      invalidInformation: {
        summary: 'Invalid business information',
        value: {
          reason: 'The submitted business information could not be verified.',
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Seller application rejected successfully.',
    schema: {
      example: {
        success: true,
        message: 'Seller application rejected successfully.',
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          business_name: 'Marto Electronics',
          status: 'REJECTED',
          approved: false,
          rejection_reason:
            'Your business registration documents are incomplete.',
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid seller UUID or rejection reason validation failed.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication token is missing or invalid.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Only Super Admin can reject seller applications.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Seller application not found.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Only pending seller applications can be rejected.',
  })
  async rejectApplication(
    @Param('sellerId', new ParseUUIDPipe()) sellerId: string,
    @Body() dto: RejectSellerDto,
  ) {
    return this.adminService.rejectApplication(sellerId, dto.reason);
  }
  // DISABLE SELLER
  @Patch('sellers/:sellerId/disable')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Disable seller',
    description:
      'Disables an approved seller, deactivates all associated shops, and preserves historical records.',
  })
  @ApiParam({
    name: 'sellerId',
    description: 'UUID of the seller.',
    type: String,
  })
  @ApiBody({ type: DisableSellerDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Seller disabled successfully.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid UUID or seller cannot be disabled.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Seller not found.',
  })
  async disableSeller(
    @Param('sellerId', new ParseUUIDPipe()) sellerId: string,
    @Body() dto: DisableSellerDto,
  ) {
    this.logger.log(`Admin requested disabling seller ${sellerId}.`);

    return this.adminService.disableSeller(sellerId, dto.reason);
  }

  @Patch('sellers/:sellerId/enable')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Enable seller',
    description:
      'Enables a disabled seller and activates all associated shops.',
  })
  @ApiParam({
    name: 'sellerId',
    description: 'UUID of the seller.',
    type: String,
  })
  @ApiBody({ type: EnableSellerDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Seller enabled successfully.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Seller cannot be enabled.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Seller not found.',
  })
  async enableSeller(
    @Param('sellerId', new ParseUUIDPipe()) sellerId: string,
    @Body() dto: EnableSellerDto,
  ) {
    this.logger.log(`Admin requested enabling seller ${sellerId}.`);

    return this.adminService.enableSeller(sellerId, dto.reason);
  }

  @Patch('sellers/:sellerId/remove')
  removeSeller(
    @Param('sellerId', ParseUUIDPipe) sellerId: string,
    @Body() dto: RemoveSellerDto,
  ) {
    this.logger.log(`Admin requested removal of seller ${sellerId}`);

    return this.adminService.removeSeller(sellerId, dto.reason);
  }
  // LIST ALL SHOPS
  @Get('shops')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get all shops',
    description:
      'Retrieves all marketplace shops with associated seller and user details. Supports pagination, search, status filtering, and sorting. Accessible only to Super Admin.',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    example: 1,
    description: 'Page number (default: 1).',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 10,
    description: 'Number of records per page (default: 10).',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    example: 'Marto',
    description:
      'Search shops by shop name, seller business name, business email, or seller email.',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ShopStatus,
    description:
      'Filter shops by status: ACTIVE, INACTIVE, SUSPENDED, or DISABLED.',
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: ['shop.created_at', 'shop.name', 'shop.status'],
    example: 'shop.created_at',
    description: 'Field used to sort the results.',
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: ['ASC', 'DESC'],
    example: 'DESC',
    description: 'Sorting direction (default: DESC).',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Shops retrieved successfully.',
    schema: {
      example: {
        success: true,
        data: [
          {
            id: '750e8400-e29b-41d4-a716-446655440000',
            name: 'Marto Electronics Store',
            status: 'ACTIVE',
            created_at: '2026-10-20T10:30:00.000Z',
            seller: {
              id: '550e8400-e29b-41d4-a716-446655440000',
              business_name: 'Marto Electronics',
              business_email: 'business@example.com',
              status: 'APPROVED',
              user: {
                id: '650e8400-e29b-41d4-a716-446655440000',
                name: 'Ali Khan',
                email: 'ali@example.com',
                email_verified: true,
              },
            },
          },
          {
            id: '850e8400-e29b-41d4-a716-446655440000',
            name: 'Marto Accessories',
            status: 'SUSPENDED',
            created_at: '2026-10-19T09:15:00.000Z',
            seller: {
              id: '950e8400-e29b-41d4-a716-446655440000',
              business_name: 'Marto Electronics',
              business_email: 'business@example.com',
              status: 'APPROVED',
              user: {
                id: '650e8400-e29b-41d4-a716-446655440000',
                name: 'Ali Khan',
                email: 'ali@example.com',
                email_verified: true,
              },
            },
          },
        ],
        meta: {
          total: 24,
          page: 1,
          limit: 10,
          totalPages: 3,
          hasNextPage: true,
          hasPreviousPage: false,
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid pagination, sorting, or status query parameters.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication token is missing or invalid.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Only Super Admin can access shops.',
  })
  async listShops(@Query() query: AdminShopsQueryDto) {
    return this.adminService.listShops(query);
  }

  // GET SHOP DETAILS
  @Get('shops/:shopId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get shop details',
    description:
      'Retrieves complete available shop information along with associated seller and user details. Accessible only to Super Admin.',
  })
  @ApiParam({
    name: 'shopId',
    description: 'UUID of the shop.',
    type: String,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Shop details retrieved successfully.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid shop UUID.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication token is missing or invalid.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Only Super Admin can access shop details.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Shop not found.',
  })
  async getShopDetails(@Param('shopId', new ParseUUIDPipe()) shopId: string) {
    this.logger.log(`Admin requested details for shop ${shopId}.`);

    return this.adminService.getShopDetails(shopId);
  }

  // UPDATE SHOP STATUS
  @Patch('shops/:shopId/status')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Update shop status',
    description:
      'Allows Super Admin to activate, deactivate, suspend, or disable any shop.',
  })
  @ApiParam({
    name: 'shopId',
    description: 'UUID of the shop.',
    type: String,
  })
  @ApiBody({
    type: UpdateAdminShopStatusDto,
    examples: {
      activate: {
        summary: 'Activate shop',
        value: { status: 'ACTIVE' },
      },
      deactivate: {
        summary: 'Deactivate shop',
        value: { status: 'INACTIVE' },
      },
      suspend: {
        summary: 'Suspend shop',
        value: { status: 'SUSPENDED' },
      },
      disable: {
        summary: 'Disable shop',
        value: { status: 'DISABLED' },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Shop status updated successfully.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid shop UUID or status.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication token is missing or invalid.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Only Super Admin can update shop status.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Shop not found.',
  })
  async updateShopStatus(
    @Param('shopId', new ParseUUIDPipe()) shopId: string,
    @Body() dto: UpdateAdminShopStatusDto,
  ) {
    return this.adminService.updateShopStatus(shopId, dto);
  }

  //====================================================
  //
  //  USER MANAGEMENT (CUSTOMERS)
  //
  //====================================================

  // GET ALL CUSTOMERS
  @Get('customers')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get all customers',
    description:
      'Retrieves paginated customer accounts with search, status filtering, and sorting. Only accessible to Super Admin.',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    example: 1,
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 10,
  })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    example: 'ali',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: UserStatus,
    description: 'Filter customers by account status.',
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: [
      'user.created_at',
      'user.name',
      'user.email',
      'user.status',
      'user.last_login_at',
    ],
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: ['ASC', 'DESC'],
    example: 'DESC',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Customers retrieved successfully.',
    schema: {
      example: {
        success: true,
        data: [
          {
            id: '650e8400-e29b-41d4-a716-446655440000',
            name: 'Ali Khan',
            email: 'ali@example.com',
            profile_pic: 'https://example.com/profile.jpg',
            role: 'CUSTOMER',
            status: 'ACTIVE',
            is_email_verified: true,
            created_at: '2026-10-20T10:30:00.000Z',
            last_login_at: '2026-10-25T12:30:00.000Z',
          },
        ],
        meta: {
          total: 24,
          page: 1,
          limit: 10,
          totalPages: 3,
          hasNextPage: true,
          hasPreviousPage: false,
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid pagination, sorting, or status query parameters.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication token is missing or invalid.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Only Super Admin can access customers.',
  })
  async listCustomers(@Query() query: AdminCustomersQueryDto) {
    this.logger.log('Admin requested customer listing.');

    return this.adminService.listCustomers(query);
  }

  // GET CUSTOMER DETAILS
  @Get('customers/:customerId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get customer details',
    description:
      'Retrieves customer account information, profile details, account monitoring information, and saved addresses. Accessible only to Super Admin.',
  })
  @ApiParam({
    name: 'customerId',
    description: 'UUID of the customer.',
    type: String,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Customer details retrieved successfully.',
    schema: {
      example: {
        success: true,
        data: {
          account: {
            id: '650e8400-e29b-41d4-a716-446655440000',
            name: 'Ali Khan',
            email: 'ali@example.com',
            role: 'CUSTOMER',
            status: 'ACTIVE',
            profile_pic: 'https://example.com/profile.jpg',
            is_email_verified: true,
            created_at: '2026-10-20T10:30:00.000Z',
            updated_at: '2026-10-25T12:30:00.000Z',
            last_login_at: '2026-10-25T12:30:00.000Z',
          },
          customer: {
            id: '750e8400-e29b-41d4-a716-446655440000',
            full_name: 'Ali Khan',
            phone: '+923001234567',
            created_at: '2026-10-20T10:30:00.000Z',
            updated_at: '2026-10-20T10:30:00.000Z',
          },
          addresses: [
            {
              id: '850e8400-e29b-41d4-a716-446655440000',
              full_name: 'Ali Khan',
              phone: '+923001234567',
              address_line: 'House 123, Street 5',
              city: 'Karachi',
              postal_code: '75500',
              is_default: true,
              created_at: '2026-10-20T10:30:00.000Z',
              updated_at: '2026-10-20T10:30:00.000Z',
            },
          ],
          orders: [],
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid customer UUID.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication token is missing or invalid.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Only Super Admin can access customer details.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Customer not found.',
  })
  async getCustomerDetails(
    @Param('customerId', new ParseUUIDPipe()) customerId: string,
  ) {
    this.logger.log(`Admin requested details for customer ${customerId}.`);

    return this.adminService.getCustomerDetails(customerId);
  }

  // UPDATE CUSTOMER PROFILE PICTURE
  @Patch('customers/:customerId/avatar')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 5 * 1024 * 1024,
      },
    }),
  )
  @ApiOperation({
    summary: 'Update customer profile picture',
    description:
      'Uploads and updates a customer profile picture using Cloudinary. Only Super Admin can perform this action.',
  })
  @ApiParam({
    name: 'customerId',
    description: 'UUID of the customer.',
    type: String,
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Customer profile picture updated successfully.',
    schema: {
      example: {
        success: true,
        message: 'Customer profile picture updated successfully.',
        data: {
          customer_id: '650e8400-e29b-41d4-a716-446655440000',
          profile_pic: 'https://res.cloudinary.com/example/profile.jpg',
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid customer UUID or missing/invalid image file.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication token is missing or invalid.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Only Super Admin can update customer profile pictures.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Customer not found.',
  })
  @ApiResponse({
    status: HttpStatus.PAYLOAD_TOO_LARGE,
    description: 'Image file exceeds the 5 MB limit.',
  })
  @ApiResponse({
    status: HttpStatus.UNSUPPORTED_MEDIA_TYPE,
    description: 'Only JPEG, PNG, and WebP images are allowed.',
  })
  async updateCustomerProfilePicture(
    @Param('customerId', new ParseUUIDPipe()) customerId: string,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({
            maxSize: 5 * 1024 * 1024,
          }),
          new FileTypeValidator({
            fileType: /^image\/(jpeg|png|webp)$/,
          }),
        ],
      }),
    )
    file: UploadedImageFile,
  ) {
    this.logger.log(
      `Admin requested profile picture update for customer ${customerId}.`,
    );

    return this.adminService.updateCustomerProfilePicture(customerId, file);
  }

  // REMOVE CUSTOMER PROFILE PICTURE
  @Delete('customers/:customerId/avatar')
  @ApiOperation({
    summary: 'Remove customer profile picture',
  })
  @ApiParam({
    name: 'customerId',
    description: 'Customer UUID',
  })
  @ApiResponse({
    status: 200,
    description: 'Customer profile picture removed successfully.',
  })
  async removeCustomerProfilePicture(
    @Param('customerId', ParseUUIDPipe) customerId: string,
  ) {
    this.logger.log(
      `Admin requested profile picture removal for customer ${customerId}.`,
    );

    return this.adminService.removeCustomerProfilePicture(customerId);
  }

  // UPDATE CUSTOMER ACCOUNT STATUS
  @Patch('customers/:customerId/status')
  @ApiOperation({
    summary: 'Update customer account status',
  })
  @ApiParam({
    name: 'customerId',
    description: 'Customer UUID',
  })
  @ApiResponse({
    status: 200,
    description: 'Customer account status updated successfully.',
  })
  async updateCustomerStatus(
    @Param('customerId', ParseUUIDPipe) customerId: string,
    @Body() dto: UpdateCustomerStatusDto,
  ) {
    this.logger.log(
      `Admin requested status update for customer ${customerId}.`,
    );

    return this.adminService.updateCustomerStatus(customerId, dto);
  }
}
