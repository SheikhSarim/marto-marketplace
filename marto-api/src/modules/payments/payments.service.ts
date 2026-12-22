import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaymentConfig } from './entities/payment-config.entity';
import { UpdatePaymentConfigDto } from './admin/dto/update-payment-config.dto';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    @InjectRepository(PaymentConfig)
    private readonly paymentConfigRepository: Repository<PaymentConfig>,
  ) {}

  private async getOrCreateConfig(): Promise<PaymentConfig> {
    let config = await this.paymentConfigRepository.findOne({ where: { singletonKey: 'default' } });
    if (!config) {
      config = this.paymentConfigRepository.create({
        singletonKey: 'default',
        codEnabled: true,
        onlinePaymentEnabled: true,
        dummyPaymentModeEnabled: true,
      });
      config = await this.paymentConfigRepository.save(config);
    }
    return config;
  }

  async getAdminConfig() {
    const config = await this.getOrCreateConfig();
    return {
      success: true,
      data: {
        codEnabled: config.codEnabled,
        onlinePaymentEnabled: config.onlinePaymentEnabled,
        dummyPaymentModeEnabled: config.dummyPaymentModeEnabled,
        updatedAt: config.updatedAt,
      },
    };
  }

  async updateConfig(dto: UpdatePaymentConfigDto) {
    const config = await this.getOrCreateConfig();
    const next = {
      codEnabled: dto.codEnabled ?? config.codEnabled,
      onlinePaymentEnabled: dto.onlinePaymentEnabled ?? config.onlinePaymentEnabled,
      dummyPaymentModeEnabled: dto.dummyPaymentModeEnabled ?? config.dummyPaymentModeEnabled,
    };

    // A method is usable only when COD is enabled, or online and demo mode are both enabled.
    if (!next.codEnabled && !(next.onlinePaymentEnabled && next.dummyPaymentModeEnabled)) {
      throw new BadRequestException('At least one usable payment method must remain enabled. Enable COD or enable both Online Payment and Dummy Payment Mode.');
    }

    config.codEnabled = next.codEnabled;
    config.onlinePaymentEnabled = next.onlinePaymentEnabled;
    config.dummyPaymentModeEnabled = next.dummyPaymentModeEnabled;
    const saved = await this.paymentConfigRepository.save(config);
    this.logger.log('Payment configuration updated successfully');
    return {
      success: true,
      message: 'Payment configuration updated successfully',
      data: {
        codEnabled: saved.codEnabled,
        onlinePaymentEnabled: saved.onlinePaymentEnabled,
        dummyPaymentModeEnabled: saved.dummyPaymentModeEnabled,
        updatedAt: saved.updatedAt,
      },
    };
  }

  async getPublicPaymentMethods() {
    const config = await this.getOrCreateConfig();
    const paymentMethods: Array<{ method: 'COD' | 'ONLINE'; mode?: 'DEMO' }> = [];
    if (config.codEnabled) paymentMethods.push({ method: 'COD' });
    if (config.onlinePaymentEnabled && config.dummyPaymentModeEnabled) {
      paymentMethods.push({ method: 'ONLINE', mode: 'DEMO' });
    }
    return { success: true, data: { paymentMethods } };
  }
}
