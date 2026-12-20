import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';

import { ShippingCompany } from './entities/shipping-company.entity';
import { CreateShippingCompanyDto } from './dto/create-shipping-company.dto';
import { UpdateShippingCompanyDto } from './dto/update-shipping-company.dto';
import { QueryShippingCompaniesDto } from './dto/query-shipping-companies.dto';

import { CloudinaryUploadService } from '../../common/uploads/cloudinary-upload.service';
import { UploadedImageFile } from '../../common/uploads/upload-file.type';
import { PaginationProvider } from 'src/common/providers/pagination.provider';

@Injectable()
export class ShippingCompaniesService {
  private readonly logger = new Logger(ShippingCompaniesService.name);

  private readonly logoFolder = 'marto/shipping-companies/logos';

  constructor(
    private readonly dataSource: DataSource,
    private readonly cloudinaryUploadService: CloudinaryUploadService,
    private readonly paginationProvider: PaginationProvider,
  ) {}

  // CREATE SHIPPING COMPANY
  async create(dto: CreateShippingCompanyDto) {
    const repository = this.dataSource.getRepository(ShippingCompany);

    const existingCompany = await repository.findOne({
      where: { companyName: dto.companyName.trim() },
    });

    if (existingCompany) {
      throw new ConflictException(
        'A shipping company with this name already exists.',
      );
    }

    const company = repository.create({
      ...dto,
      companyName: dto.companyName.trim(),
      contactName: dto.contactName.trim(),
      contactEmail: dto.contactEmail.trim().toLowerCase(),
      sameCityCharge: dto.sameCityCharge.toFixed(2),
      nationwideCharge: dto.nationwideCharge.toFixed(2),
      isEnabled: true,
      isDefault: false,
    });

    const savedCompany = await repository.save(company);

    this.logger.log(
      `Shipping company created: ${savedCompany.companyName} (${savedCompany.id}).`,
    );

    return {
      success: true,
      message: 'Shipping company created successfully.',
      data: this.formatCompany(savedCompany),
    };
  }

  // GET ALL SHIPPING COMPANIES
  async findAll(query: QueryShippingCompaniesDto) {
    const repository = this.dataSource.getRepository(ShippingCompany);

    const queryBuilder = repository.createQueryBuilder('company');

    if (query.isEnabled !== undefined) {
      queryBuilder.andWhere('company.isEnabled = :isEnabled', {
        isEnabled: query.isEnabled,
      });
    }

    if (query.isDefault !== undefined) {
      queryBuilder.andWhere('company.isDefault = :isDefault', {
        isDefault: query.isDefault,
      });
    }

    const result = await this.paginationProvider.paginate(queryBuilder, query, {
      searchFields: ['company.companyName'],
      allowedSortFields: [
        'company.companyName',
        'company.createdAt',
        'company.sameCityCharge',
        'company.nationwideCharge',
      ],
      defaultSortField: 'company.isDefault',
      defaultSortOrder: 'DESC',
      secondarySortField: 'company.createdAt',
      secondarySortOrder: 'DESC',
    });

    return {
      success: true,
      data: result.data.map((company) => this.formatCompany(company)),
      meta: result.meta,
    };
  }

  // GET SHIPPING COMPANY DETAILS
  async findOne(id: string) {
    const company = await this.getCompanyOrFail(id);

    return {
      success: true,
      data: this.formatCompany(company),
    };
  }

  // UPDATE SHIPPING COMPANY
  async update(id: string, dto: UpdateShippingCompanyDto) {
    const repository = this.dataSource.getRepository(ShippingCompany);
    const company = await this.getCompanyOrFail(id);

    if (dto.companyName) {
      const companyName = dto.companyName.trim();

      const existingCompany = await repository.findOne({
        where: { companyName },
      });

      if (existingCompany && existingCompany.id !== id) {
        throw new ConflictException(
          'A shipping company with this name already exists.',
        );
      }

      company.companyName = companyName;
    }

    if (dto.contactName !== undefined) {
      company.contactName = dto.contactName.trim();
    }

    if (dto.contactEmail !== undefined) {
      company.contactEmail = dto.contactEmail.trim().toLowerCase();
    }

    if (dto.sameCityCharge !== undefined) {
      company.sameCityCharge = dto.sameCityCharge.toFixed(2);
    }

    if (dto.nationwideCharge !== undefined) {
      company.nationwideCharge = dto.nationwideCharge.toFixed(2);
    }

    const updatedCompany = await repository.save(company);

    this.logger.log(`Shipping company updated: ${id}.`);

    return {
      success: true,
      message: 'Shipping company updated successfully.',
      data: this.formatCompany(updatedCompany),
    };
  }

  // UPLOAD / REPLACE COMPANY LOGO
  async uploadLogo(id: string, file: UploadedImageFile) {
    const repository = this.dataSource.getRepository(ShippingCompany);
    const company = await this.getCompanyOrFail(id);

    const oldPublicId = company.logoPublicId;

    const uploadedImage = await this.cloudinaryUploadService.uploadImage(
      file,
      this.logoFolder,
    );

    company.logoUrl = uploadedImage.url;
    company.logoPublicId = uploadedImage.publicId;

    try {
      await repository.save(company);
    } catch (error) {
      await this.cloudinaryUploadService.deleteImage(uploadedImage.publicId);
      throw error;
    }

    if (oldPublicId) {
      await this.cloudinaryUploadService.deleteImage(oldPublicId);
    }

    this.logger.log(`Logo uploaded for shipping company ${id}.`);

    return {
      success: true,
      message: 'Shipping company logo uploaded successfully.',
      data: {
        id: company.id,
        logoUrl: company.logoUrl,
      },
    };
  }

  // REMOVE COMPANY LOGO
  async removeLogo(id: string) {
    const repository = this.dataSource.getRepository(ShippingCompany);
    const company = await this.getCompanyOrFail(id);

    if (!company.logoUrl) {
      throw new BadRequestException(
        'This shipping company does not have a logo.',
      );
    }

    const oldPublicId = company.logoPublicId;

    company.logoUrl = null;
    company.logoPublicId = null;

    await repository.save(company);

    if (oldPublicId) {
      await this.cloudinaryUploadService.deleteImage(oldPublicId);
    }

    this.logger.log(`Logo removed for shipping company ${id}.`);

    return {
      success: true,
      message: 'Shipping company logo removed successfully.',
    };
  }

  // SET DEFAULT SHIPPING COMPANY
  async setDefault(id: string) {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(ShippingCompany);

      const company = await repository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!company) {
        throw new NotFoundException('Shipping company not found.');
      }

      if (!company.isEnabled) {
        throw new BadRequestException(
          'A disabled shipping company cannot be set as default.',
        );
      }

      await repository.update({ isDefault: true }, { isDefault: false });

      company.isDefault = true;
      const updatedCompany = await repository.save(company);

      this.logger.log(`Default shipping company changed to ${id}.`);

      return {
        success: true,
        message: 'Default shipping company updated successfully.',
        data: this.formatCompany(updatedCompany),
      };
    });
  }

  // ENABLE / DISABLE SHIPPING COMPANY
  async updateStatus(id: string, isEnabled: boolean) {
    const repository = this.dataSource.getRepository(ShippingCompany);
    const company = await this.getCompanyOrFail(id);

    company.isEnabled = isEnabled;

    // A disabled company cannot remain the default company.
    if (!isEnabled) {
      company.isDefault = false;
    }

    const updatedCompany = await repository.save(company);

    this.logger.log(
      `Shipping company ${id} status changed to ${isEnabled ? 'ENABLED' : 'DISABLED'}.`,
    );

    return {
      success: true,
      message: `Shipping company ${isEnabled ? 'enabled' : 'disabled'} successfully.`,
      data: this.formatCompany(updatedCompany),
    };
  }

  // SOFT DELETE SHIPPING COMPANY
  async remove(id: string) {
    const repository = this.dataSource.getRepository(ShippingCompany);
    const company = await this.getCompanyOrFail(id);

    const oldPublicId = company.logoPublicId;

    company.isDefault = false;

    await repository.save(company);
    await repository.softRemove(company);

    if (oldPublicId) {
      await this.cloudinaryUploadService.deleteImage(oldPublicId);
    }

    this.logger.log(`Shipping company soft-deleted: ${id}.`);

    return {
      success: true,
      message: 'Shipping company deleted successfully.',
    };
  }

  // PUBLIC DEFAULT SHIPPING COMPANY
  async getDefaultCompany() {
    const repository = this.dataSource.getRepository(ShippingCompany);

    const company = await repository.findOne({
      where: {
        isDefault: true,
        isEnabled: true,
      },
    });

    if (!company) {
      throw new NotFoundException(
        'No default shipping company is currently configured.',
      );
    }

    return {
      success: true,
      data: {
        companyName: company.companyName,
        logoUrl: company.logoUrl,
        sameCityCharge: company.sameCityCharge,
        nationwideCharge: company.nationwideCharge,
      },
    };
  }

  // PUBLIC ENABLED SHIPPING OPTIONS (SAFE FIELDS ONLY)
  async getPublicEnabledCompanies() {
    const companies = await this.dataSource
      .getRepository(ShippingCompany)
      .find({
        where: { isEnabled: true },
        order: { isDefault: 'DESC', companyName: 'ASC' },
        select: [
          'id',
          'companyName',
          'logoUrl',
          'sameCityCharge',
          'nationwideCharge',
          'isDefault',
        ],
      });

    return {
      success: true,
      data: companies.map((company) => ({
        id: company.id,
        companyName: company.companyName,
        logoUrl: company.logoUrl,
        sameCityCharge: company.sameCityCharge,
        nationwideCharge: company.nationwideCharge,
        isDefault: company.isDefault,
      })),
    };
  }

  // PRIVATE HELPERS
  private async getCompanyOrFail(id: string) {
    const company = await this.dataSource
      .getRepository(ShippingCompany)
      .findOne({
        where: { id },
      });

    if (!company) {
      throw new NotFoundException('Shipping company not found.');
    }

    return company;
  }

  private formatCompany(company: ShippingCompany) {
    return {
      id: company.id,
      companyName: company.companyName,
      contactName: company.contactName,
      contactEmail: company.contactEmail,
      logoUrl: company.logoUrl,
      sameCityCharge: company.sameCityCharge,
      nationwideCharge: company.nationwideCharge,
      isEnabled: company.isEnabled,
      isDefault: company.isDefault,
      createdAt: company.createdAt,
      updatedAt: company.updatedAt,
    };
  }
}
