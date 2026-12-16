import {
  Controller,
  Get,
  Logger,
  Query,
  Param,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';

import { PlatformFeesService } from './platform-fees.service';
import { PlatformFeeQueryDto } from './dto/platform-fee-query.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from 'src/common/enums/user-roles.enum';

@ApiTags('Platform Fees')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
@Controller('platform-fees')
export class PlatformFeesController {
  private readonly logger = new Logger(PlatformFeesController.name);

  constructor(private readonly platformFeesService: PlatformFeesService) {}

  @Get()
  @ApiOperation({
    summary: 'Get all platform fee transactions',
  })
  async findAll(@Query() query: PlatformFeeQueryDto) {
    this.logger.log('Super Admin requested platform fee transactions');

    return this.platformFeesService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get platform fee transaction details',
  })
  @ApiParam({
    name: 'id',
    description: 'Platform fee transaction UUID',
  })
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    this.logger.log(`Super Admin requested platform fee transaction: ${id}`);

    return this.platformFeesService.findOne(id);
  }
}
