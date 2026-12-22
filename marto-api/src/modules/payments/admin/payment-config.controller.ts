import { Body, Controller, Get, Logger, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { UserRole } from '../../../common/enums/user-roles.enum';
import { PaymentsService } from '../payments.service';
import { UpdatePaymentConfigDto } from './dto/update-payment-config.dto';

@ApiTags('Admin - Payment Configuration')
@ApiBearerAuth()
@Controller('admin/payment-config')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
export class PaymentConfigAdminController {
  private readonly logger = new Logger(PaymentConfigAdminController.name);
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  @ApiOperation({ summary: 'Get marketplace payment configuration (Super Admin only)' })
  @ApiOkResponse({ schema: { example: { success: true, data: { codEnabled: true, onlinePaymentEnabled: true, dummyPaymentModeEnabled: true, updatedAt: '2026-12-21T12:00:00.000Z' } } } })
  getConfig() {
    this.logger.log('Super Admin requested payment configuration');
    return this.paymentsService.getAdminConfig();
  }

  @Patch()
  @ApiOperation({ summary: 'Update marketplace payment configuration (Super Admin only)' })
  @ApiOkResponse({ schema: { example: { success: true, message: 'Payment configuration updated successfully', data: { codEnabled: true, onlinePaymentEnabled: false, dummyPaymentModeEnabled: false, updatedAt: '2026-12-21T12:00:00.000Z' } } } })
  updateConfig(@Body() dto: UpdatePaymentConfigDto) {
    this.logger.log('Super Admin requested payment configuration update');
    return this.paymentsService.updateConfig(dto);
  }
}
