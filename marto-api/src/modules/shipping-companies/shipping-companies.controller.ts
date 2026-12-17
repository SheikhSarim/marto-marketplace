import { Controller, Get, Logger } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { ShippingCompaniesService } from './shipping-companies.service';

@ApiTags('Shipping Companies')
@Controller('shipping-companies')
export class ShippingCompaniesController {
  private readonly logger = new Logger(ShippingCompaniesController.name);

  constructor(
    private readonly shippingCompaniesService: ShippingCompaniesService,
  ) {}

  @Get('default')
  @ApiOperation({
    summary: 'Get default shipping company and shipping charges',
  })
  getDefaultCompany() {
    this.logger.log('Fetching default shipping company');
    return this.shippingCompaniesService.getDefaultCompany();
  }
}
