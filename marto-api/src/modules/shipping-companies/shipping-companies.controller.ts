import { Controller, Get, Logger } from '@nestjs/common';
import { ApiOperation, ApiOkResponse, ApiTags } from '@nestjs/swagger';

import { ShippingCompaniesService } from './shipping-companies.service';

@ApiTags('Shipping Companies')
@Controller('shipping-companies')
export class ShippingCompaniesController {
  private readonly logger = new Logger(ShippingCompaniesController.name);

  constructor(
    private readonly shippingCompaniesService: ShippingCompaniesService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Get all enabled shipping companies',
    description:
      'Returns publicly available shipping companies with their delivery charges.',
  })
  @ApiOkResponse({
    description: 'Enabled shipping companies retrieved successfully.',
    schema: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          companyName: { type: 'string', example: 'M&P Express' },
          logoUrl: {
            type: 'string',
            nullable: true,
            example: 'https://example.com/logo.png',
          },
          sameCityCharge: { type: 'number', example: 150 },
          nationwideCharge: { type: 'number', example: 250 },
          isDefault: { type: 'boolean', example: true },
        },
      },
    },
  })
  getPublicCompanies() {
    this.logger.log('Fetching public enabled shipping companies');
    return this.shippingCompaniesService.getPublicEnabledCompanies();
  }

  @Get('default')
  @ApiOperation({
    summary: 'Get default shipping company and shipping charges',
  })
  getDefaultCompany() {
    this.logger.log('Fetching default shipping company');
    return this.shippingCompaniesService.getDefaultCompany();
  }
}
