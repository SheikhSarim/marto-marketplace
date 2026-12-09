
import {
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';

import { UserStatus } from '../../../common/enums/user-status.enum';

export class UpdateCustomerStatusDto {
  @ApiProperty({
    description: 'Customer status to be updated.',
    enum: UserStatus,
    example: UserStatus.SUSPENDED,
    enumName: 'UserStatus',
  })
  @IsEnum(UserStatus)
  status!: UserStatus;

  @ApiPropertyOptional({
    description:
      'Reason for the status change. Required for all statuses except ACTIVE.',
    example: 'Customer account suspended due to policy violation.',
    maxLength: 500,
    required: false,
  })
  @ValidateIf(
    (dto: UpdateCustomerStatusDto) => dto.status !== UserStatus.ACTIVE,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason?: string;
}
