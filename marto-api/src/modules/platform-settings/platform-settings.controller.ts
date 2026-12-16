import {
  Body,
  Controller,
  Get,
  Logger,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { PlatformSettingsService } from './platform-settings.service';
import { UpdatePlatformFeeDto } from './dto/update-platform-fee.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from 'src/common/enums/user-roles.enum';
import { Auth } from '../auth/decorators/auth.decorator';
import { AuthType } from '../auth/enum/auth-type.enum';

@ApiTags('Platform Settings')
@ApiBearerAuth()
@Controller('admin/platform-settings')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
export class PlatformSettingsController {
  private readonly logger = new Logger(PlatformSettingsController.name);

  constructor(
    private readonly platformSettingsService: PlatformSettingsService,
  ) {}

  @Get()
  @Auth(AuthType.None)
  @ApiOperation({ summary: 'Get platform settings (Super Admin only)' })
  async getSettings() {
    this.logger.log('Fetching platform settings');

    return this.platformSettingsService.getSettings();
  }

  @Patch('platform-fee')
  @ApiOperation({ summary: 'Update platform fee (Super Admin only)' })
  async updatePlatformFee(@Body() dto: UpdatePlatformFeeDto) {
    this.logger.log('Super Admin requested platform fee update');

    return this.platformSettingsService.updatePlatformFee(dto);
  }
}
