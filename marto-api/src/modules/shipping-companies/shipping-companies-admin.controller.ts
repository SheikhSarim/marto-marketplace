import {
  Body,
  Controller,
  Delete,
  Get,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../../common/enums/user-roles.enum';

import { ShippingCompaniesService } from './shipping-companies.service';
import { CreateShippingCompanyDto } from './dto/create-shipping-company.dto';
import { UpdateShippingCompanyDto } from './dto/update-shipping-company.dto';
import { UpdateShippingCompanyStatusDto } from './dto/update-shipping-company-status.dto';
import { QueryShippingCompaniesDto } from './dto/query-shipping-companies.dto';
import type { UploadedImageFile } from '../../common/uploads/upload-file.type';

@ApiTags('Admin Shipping Companies')
@ApiBearerAuth()
@Controller('admin/shipping-companies')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
export class ShippingCompaniesAdminController {
  private readonly logger = new Logger(ShippingCompaniesAdminController.name);

  constructor(
    private readonly shippingCompaniesService: ShippingCompaniesService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a shipping company' })
  create(@Body() dto: CreateShippingCompanyDto) {
    this.logger.log('Creating shipping company');
    return this.shippingCompaniesService.create(dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Get all shipping companies',
    description:
      'Returns a paginated list of shipping companies. Supports search, filtering, and sorting.',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    example: 1,
    description: 'Page number (minimum: 1).',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 10,
    description: 'Number of records per page (1-100).',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    example: 'Karachi',
    description: 'Search shipping companies by company name.',
  })
  @ApiQuery({
    name: 'isEnabled',
    required: false,
    type: Boolean,
    example: true,
    description: 'Filter by enabled or disabled status.',
  })
  @ApiQuery({
    name: 'isDefault',
    required: false,
    type: Boolean,
    example: true,
    description: 'Filter by default shipping company.',
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    type: String,
    enum: [
      'company.companyName',
      'company.createdAt',
      'company.sameCityCharge',
      'company.nationwideCharge',
    ],
    example: 'company.createdAt',
    description: 'Field used to sort the results.',
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: ['ASC', 'DESC'],
    example: 'DESC',
    description: 'Sorting direction.',
  })
  @ApiOkResponse({
    description: 'Paginated shipping companies retrieved successfully.',
    schema: {
      example: {
        success: true,
        data: [
          {
            id: '7912b76f-b81b-49dc-ae8a-07066672e046',
            companyName: 'Karachi Express',
            contactName: 'Ahmed Khan',
            contactEmail: 'ahmed@example.com',
            logoUrl: null,
            sameCityCharge: '150.00',
            nationwideCharge: '250.00',
            isEnabled: true,
            isDefault: true,
            createdAt: '2026-12-16T13:38:48.288Z',
            updatedAt: '2026-12-16T13:38:48.288Z',
          },
        ],
        meta: {
          total: 15,
          page: 1,
          limit: 10,
          totalPages: 2,
          hasNextPage: true,
          hasPreviousPage: false,
        },
      },
    },
  })
  findAll(@Query() query: QueryShippingCompaniesDto) {
    return this.shippingCompaniesService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get shipping company details' })
  findOne(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.shippingCompaniesService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update shipping company details' })
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateShippingCompanyDto,
  ) {
    this.logger.log(`Updating shipping company: ${id}`);
    return this.shippingCompaniesService.update(id, dto);
  }

  @Patch(':id/default')
  @ApiOperation({ summary: 'Set shipping company as default' })
  setDefault(@Param('id', new ParseUUIDPipe()) id: string) {
    this.logger.log(`Setting default shipping company: ${id}`);
    return this.shippingCompaniesService.setDefault(id);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Enable or disable shipping company' })
  updateStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateShippingCompanyStatusDto,
  ) {
    this.logger.log(`Updating shipping company status: ${id}`);
    return this.shippingCompaniesService.updateStatus(id, dto.isEnabled);
  }

  @Patch(':id/logo')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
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
  @ApiOperation({ summary: 'Upload or replace shipping company logo' })
  uploadLogo(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 5 * 1024 * 1024 }),
          new FileTypeValidator({
            fileType: /^image\/(jpeg|png|webp)$/,
          }),
        ],
      }),
    )
    file: UploadedImageFile,
  ) {
    this.logger.log(`Uploading shipping company logo: ${id}`);
    return this.shippingCompaniesService.uploadLogo(id, file);
  }

  @Delete(':id/logo')
  @ApiOperation({ summary: 'Remove shipping company logo' })
  removeLogo(@Param('id', new ParseUUIDPipe()) id: string) {
    this.logger.log(`Removing shipping company logo: ${id}`);
    return this.shippingCompaniesService.removeLogo(id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete shipping company' })
  remove(@Param('id', new ParseUUIDPipe()) id: string) {
    this.logger.log(`Deleting shipping company: ${id}`);
    return this.shippingCompaniesService.remove(id);
  }
}
