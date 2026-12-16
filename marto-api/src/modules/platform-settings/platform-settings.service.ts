import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { PlatformSetting } from './entities/platform-setting.entity';
import { UpdatePlatformFeeDto } from './dto/update-platform-fee.dto';

@Injectable()
export class PlatformSettingsService {
  private readonly logger = new Logger(PlatformSettingsService.name);

  constructor(
    @InjectRepository(PlatformSetting)
    private readonly settingsRepository: Repository<PlatformSetting>,
  ) {}

  private async getOrCreateSettings(): Promise<PlatformSetting> {
    let settings = await this.settingsRepository.findOne({
      where: { singletonKey: 'default' },
    });

    if (!settings) {
      settings = this.settingsRepository.create({
        singletonKey: 'default',
        platformFee: 10,
      });

      settings = await this.settingsRepository.save(settings);
    }

    return settings;
  }

  async getSettings() {
    const settings = await this.getOrCreateSettings();

    return {
      platformFee: settings.platformFee,
      currency: 'PKR',
      updatedAt: settings.updatedAt,
    };
  }

  async updatePlatformFee(dto: UpdatePlatformFeeDto) {
    const settings = await this.getOrCreateSettings();

    settings.platformFee = dto.platformFee;

    const updatedSettings = await this.settingsRepository.save(settings);

    this.logger.log(
      `Platform fee updated to PKR ${updatedSettings.platformFee}`,
    );

    return {
      message: 'Platform fee updated successfully',
      platformFee: updatedSettings.platformFee,
      currency: 'PKR',
      updatedAt: updatedSettings.updatedAt,
    };
  }
}
