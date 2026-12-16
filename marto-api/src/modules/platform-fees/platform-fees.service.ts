import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { PlatformFeeTransaction } from './entities/platform-fee-transaction.entity';
import { PlatformFeeQueryDto } from './dto/platform-fee-query.dto';

@Injectable()
export class PlatformFeesService {
  private readonly logger = new Logger(PlatformFeesService.name);

  constructor(
    @InjectRepository(PlatformFeeTransaction)
    private readonly transactionRepository: Repository<PlatformFeeTransaction>,
  ) {}

  async findAll(query: PlatformFeeQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    if (
      query.startDate &&
      query.endDate &&
      new Date(query.startDate) > new Date(query.endDate)
    ) {
      throw new BadRequestException('Start date cannot be later than end date');
    }

    const queryBuilder = this.transactionRepository
      .createQueryBuilder('transaction')
      .leftJoinAndSelect('transaction.seller', 'seller');

    if (query.status) {
      queryBuilder.andWhere('transaction.status = :status', {
        status: query.status,
      });
    }

    if (query.sellerId) {
      queryBuilder.andWhere('seller.id = :sellerId', {
        sellerId: query.sellerId,
      });
    }

    if (query.startDate) {
      queryBuilder.andWhere('transaction.created_at >= :startDate', {
        startDate: new Date(query.startDate),
      });
    }

    if (query.endDate) {
      queryBuilder.andWhere('transaction.created_at <= :endDate', {
        endDate: new Date(query.endDate),
      });
    }

    queryBuilder
      .orderBy('transaction.created_at', 'DESC')
      .addOrderBy('transaction.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [transactions, total] = await queryBuilder.getManyAndCount();

    this.logger.log(
      `Retrieved ${transactions.length} platform fee transactions`,
    );

    return {
      data: transactions,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const transaction = await this.transactionRepository.findOne({
      where: { id },
      relations: ['seller'],
    });

    if (!transaction) {
      throw new NotFoundException(
        `Platform fee transaction with ID ${id} not found`,
      );
    }

    this.logger.log(`Retrieved platform fee transaction: ${id}`);

    return transaction;
  }
}
