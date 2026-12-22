import { Controller, Get, Logger } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Auth } from '../auth/decorators/auth.decorator';
import { AuthType } from '../auth/enum/auth-type.enum';
import { PaymentsService } from './payments.service';

@ApiTags('Payment Configuration')
@Controller('payment-config')
@Auth(AuthType.None)
export class PaymentsController {
  private readonly logger = new Logger(PaymentsController.name);
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  @ApiOperation({ summary: 'Get payment methods currently available to customers' })
  @ApiOkResponse({ schema: { example: { success: true, data: { paymentMethods: [{ method: 'COD' }, { method: 'ONLINE', mode: 'DEMO' }] } } } })
  getAvailableMethods() {
    this.logger.log('Fetching publicly available payment methods');
    return this.paymentsService.getPublicPaymentMethods();
  }
}
