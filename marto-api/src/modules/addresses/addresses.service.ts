import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

import { Address } from './entities/address.entity';
import { Customer } from '../customers/entities/customer.entity';
import { CreateAddressDto } from './dto/create-address.dto';
import { UpdateAddressDto } from './dto/update-address.dto';

@Injectable()
export class AddressesService {
  private readonly MAX_ADDRESSES = 10;
  constructor(
    @InjectRepository(Address)
    private readonly addressRepository: Repository<Address>,

    @InjectRepository(Customer)
    private readonly customerRepository: Repository<Customer>,

    private readonly dataSource: DataSource,
  ) {}

  private async getCustomer(userId: string): Promise<Customer> {
    const customer = await this.customerRepository.findOne({
      where: {
        user: { id: userId },
      },
    });

    if (!customer) {
      throw new NotFoundException('Customer profile not found');
    }

    return customer;
  }

  private async getOwnedAddress(
    addressId: string,
    customerId: string,
  ): Promise<Address> {
    const address = await this.addressRepository.findOne({
      where: {
        id: addressId,
        customer: { id: customerId },
      },
    });

    if (!address) {
      throw new NotFoundException('Address not found');
    }

    return address;
  }

  async findAll(userId: string) {
    const customer = await this.getCustomer(userId);

    const addresses = await this.addressRepository.find({
      where: {
        customer: { id: customer.id },
      },
      order: {
        is_default: 'DESC',
        updated_at: 'DESC',
      },
    });

    return {
      id: customer.id,
      addresses: addresses.map((address) => ({
        id: address.id,
        full_name: address.full_name,
        phone: address.phone,
        address_line: address.address_line,
        city: address.city,
        postal_code: address.postal_code,
        is_default: address.is_default,
      })),
    };
  }

  async findOne(userId: string, addressId: string) {
    const customer = await this.getCustomer(userId);

    return this.getOwnedAddress(addressId, customer.id);
  }

  async create(userId: string, dto: CreateAddressDto) {
    const customer = await this.getCustomer(userId);

    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Address);

      const existingCount = await repository.count({
        where: {
          customer: { id: customer.id },
        },
      });

      if (existingCount >= this.MAX_ADDRESSES) {
        throw new BadRequestException(
          `You can save a maximum of ${this.MAX_ADDRESSES} addresses.`,
        );
      }

      const shouldBeDefault = dto.is_default ?? existingCount === 0;

      if (shouldBeDefault) {
        await repository
          .createQueryBuilder()
          .update(Address)
          .set({ is_default: false })
          .where('"customer_id" = :customerId', {
            customerId: customer.id,
          })
          .execute();
      }

      const address = repository.create({
        full_name: dto.full_name.trim(),
        phone: dto.phone.trim(),
        address_line: dto.address_line.trim(),
        city: dto.city.trim(),
        postal_code: dto.postal_code?.trim() || null,
        is_default: shouldBeDefault,
        customer,
      });

      return repository.save(address);
    });
  }

  async update(userId: string, addressId: string, dto: UpdateAddressDto) {
    const customer = await this.getCustomer(userId);

    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Address);

      const address = await repository.findOne({
        where: {
          id: addressId,
          customer: { id: customer.id },
        },
      });

      if (!address) {
        throw new NotFoundException('Address not found');
      }

      if (dto.is_default === true) {
        await repository
          .createQueryBuilder()
          .update(Address)
          .set({ is_default: false })
          .where('"customer_id" = :customerId', {
            customerId: customer.id,
          })
          .execute();
      }

      if (dto.full_name !== undefined) {
        address.full_name = dto.full_name.trim();
      }

      if (dto.phone !== undefined) {
        address.phone = dto.phone.trim();
      }

      if (dto.address_line !== undefined) {
        address.address_line = dto.address_line.trim();
      }

      if (dto.city !== undefined) {
        address.city = dto.city.trim();
      }

      if (dto.postal_code !== undefined) {
        address.postal_code = dto.postal_code?.trim() || null;
      }

      if (dto.is_default !== undefined) {
        address.is_default = dto.is_default;
      }

      return repository.save(address);
    });
  }

  async remove(userId: string, addressId: string) {
    const customer = await this.getCustomer(userId);

    const address = await this.getOwnedAddress(addressId, customer.id);

    await this.addressRepository.remove(address);

    return {
      message: 'Address deleted successfully',
    };
  }

  async setDefault(userId: string, addressId: string) {
    const customer = await this.getCustomer(userId);

    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Address);

      const address = await repository.findOne({
        where: {
          id: addressId,
          customer: { id: customer.id },
        },
      });

      if (!address) {
        throw new NotFoundException('Address not found');
      }

      await repository
        .createQueryBuilder()
        .update(Address)
        .set({ is_default: false })
        .where('"customer_id" = :customerId', {
          customerId: customer.id,
        })
        .execute();

      address.is_default = true;

      return repository.save(address);
    });
  }
}
