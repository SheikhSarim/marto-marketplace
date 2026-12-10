import {
  Injectable,
  ConflictException,
  NotFoundException,
  Logger,
  BadRequestException,
} from '@nestjs/common';

import { DataSource } from 'typeorm';

import { Seller } from '../sellers/entities/seller.entity';
import { Shop } from '../shops/entities/shop.entity';

import { ShopStatus } from 'src/common/enums/shop-status.enum';

import { SellerStatus } from '../../common/enums/seller-status.enum';
import { MailService } from '../mail/mail.service';
import { AdminSellersQueryDto } from './dto/admin-sellers-query.dto';
import { PaginationProvider } from 'src/common/providers/pagination.provider';
import { DisabledBy } from 'src/common/enums/disable-by.enum';
import { UpdateAdminShopStatusDto } from './dto/update-shop-status-byadmin.dto';
import { AdminShopsQueryDto } from './dto/admin-shops-query.dto';
import { UserRole } from 'src/common/enums/user-roles.enum';
import { AdminCustomersQueryDto } from './dto/admin-customers-query.dto';
import { User } from '../users/entities/user.entity';
import { UploadedImageFile } from 'src/common/uploads/upload-file.type';
import { CloudinaryUploadService } from 'src/common/uploads/cloudinary-upload.service';
import { UpdateCustomerStatusDto } from './dto/update-customer.status..dto';

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly mailService: MailService,
    private readonly paginationProvider: PaginationProvider,
    private readonly cloudinaryUploadService: CloudinaryUploadService,
  ) {}

  // GET ALL SELLERS
  async listSellers(query: AdminSellersQueryDto) {
    const queryBuilder = this.dataSource
      .getRepository(Seller)
      .createQueryBuilder('seller')
      .innerJoinAndSelect('seller.user', 'user')
      .leftJoinAndSelect('seller.shops', 'shop')
      .leftJoinAndSelect('shop.shopCategory', 'shopCategory');

    // Status filter
    if (query.status) {
      queryBuilder.andWhere('seller.status = :status', {
        status: query.status,
      });
    }

    const result = await this.paginationProvider.paginate(queryBuilder, query, {
      searchFields: [
        'seller.business_name',
        'seller.business_email',
        'user.name',
        'user.email',
      ],
      allowedSortFields: [
        'seller.created_at',
        'seller.business_name',
        'seller.business_email',
        'seller.status',
      ],
      defaultSortField: 'seller.created_at',
    });

    return {
      success: true,
      data: result.data.map((seller) => ({
        id: seller.id,
        business_name: seller.business_name,
        business_email: seller.business_email,
        city: seller.city,
        status: seller.status,
        approved: seller.approved,
        rejection_reason: seller.rejection_reason,
        created_at: seller.created_at,

        user: {
          id: seller.user.id,
          name: seller.user.name,
          email: seller.user.email,
          email_verified: seller.user.is_email_verified,
        },

        shops: (seller.shops ?? []).map((shop) => ({
          id: shop.id,
          name: shop.name,
          status: shop.status,
          custom_category_name: shop.custom_category_name,
          shopCategory: shop.shopCategory
            ? {
                id: shop.shopCategory.id,
                name: shop.shopCategory.name,
              }
            : null,
        })),
      })),
      meta: result.meta,
    };
  }

  // GET SELLER DETAILS
  async getSellerDetails(sellerId: string) {
    const sellerRepository = this.dataSource.getRepository(Seller);

    const seller = await sellerRepository.findOne({
      where: { id: sellerId },
      relations: ['user', 'shops', 'shops.shopCategory'],
    });

    if (!seller) {
      throw new NotFoundException('Seller not found.');
    }

    this.logger.log(`Admin fetched details for seller ${sellerId}.`);

    return {
      success: true,
      data: {
        id: seller.id,
        business_name: seller.business_name,
        business_email: seller.business_email,
        business_phone: seller.business_phone,
        business_address: seller.business_address,
        city: seller.city,
        status: seller.status,
        approved: seller.approved,
        rejection_reason: seller.rejection_reason,
        created_at: seller.created_at,
        updated_at: seller.updated_at,

        user: {
          id: seller.user.id,
          name: seller.user.name,
          email: seller.user.email,
          profile_pic: seller.user.profile_pic,
          is_email_verified: seller.user.is_email_verified,
          status: seller.user.status,
          created_at: seller.user.created_at,
          updated_at: seller.user.updated_at,
        },

        shops: (seller.shops ?? []).map((shop) => ({
          id: shop.id,
          name: shop.name,
          description: shop.description,
          logo_url: shop.logo_url,
          cover_image_url: shop.cover_image_url,
          address: shop.address,
          city: shop.city,
          contact_phone: shop.contact_phone,
          contact_email: shop.contact_email,
          opening_hours: shop.opening_hours,
          delivery_information: shop.delivery_information,
          status: shop.status,
          disabled_by: shop.disabled_by,
          created_at: shop.created_at,
          updated_at: shop.updated_at,

          // NEW SHOP CATEGORY FIELDS
          custom_category_name: shop.custom_category_name,

          shopCategory: shop.shopCategory
            ? {
                id: shop.shopCategory.id,
                name: shop.shopCategory.name,
              }
            : null,
        })),
      },
    };
  }

  // DISABLE SELLER
  async disableSeller(sellerId: string, reason: string) {
    return this.dataSource.transaction(async (manager) => {
      const sellerRepository = manager.getRepository(Seller);
      const shopRepository = manager.getRepository(Shop);

      const seller = await sellerRepository.findOne({
        where: { id: sellerId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!seller) {
        throw new NotFoundException('Seller not found.');
      }

      if (seller.status !== SellerStatus.APPROVED) {
        throw new BadRequestException('Only approved sellers can be disabled.');
      }

      seller.status = SellerStatus.DISABLED;
      seller.disable_reason = reason;

      await sellerRepository.save(seller);

      const shops = await shopRepository.find({
        where: { seller: { id: sellerId } },
      });

      for (const shop of shops) {
        shop.status = ShopStatus.INACTIVE;
        shop.disabled_by = DisabledBy.ADMIN;
      }

      if (shops.length > 0) {
        await shopRepository.save(shops);
      }

      this.logger.log(
        `Seller ${sellerId} disabled by admin. ${shops.length} associated shop(s) deactivated.`,
      );

      return {
        success: true,
        message: 'Seller disabled successfully.',
        data: {
          seller_id: seller.id,
          status: seller.status,
          disable_reason: seller.disable_reason,
          deactivated_shops: shops.length,
        },
      };
    });
  }

  async enableSeller(sellerId: string, reason?: string) {
    return this.dataSource.transaction(async (manager) => {
      const sellerRepository = manager.getRepository(Seller);
      const shopRepository = manager.getRepository(Shop);

      const seller = await sellerRepository.findOne({
        where: { id: sellerId },
      });

      if (!seller) {
        throw new NotFoundException('Seller not found.');
      }

      if (seller.status !== SellerStatus.DISABLED) {
        throw new BadRequestException('Only disabled sellers can be enabled.');
      }

      const shops = await shopRepository.find({
        where: { seller: { id: sellerId } },
      });

      seller.status = SellerStatus.APPROVED;
      seller.approved = true;
      seller.disable_reason = null;

      await sellerRepository.save(seller);

      for (const shop of shops) {
        shop.status = ShopStatus.ACTIVE;
        shop.disabled_by = null;
      }

      if (shops.length > 0) {
        await shopRepository.save(shops);
      }

      this.logger.log(
        `Seller ${sellerId} enabled by admin. ${shops.length} associated shop(s) activated.`,
      );

      return {
        success: true,
        message: 'Seller enabled successfully.',
        data: {
          seller_id: seller.id,
          status: seller.status,
          activated_shops: shops.length,
        },
      };
    });
  }

  async removeSeller(sellerId: string, reason: string) {
    return this.dataSource.transaction(async (manager) => {
      const sellerRepository = manager.getRepository(Seller);
      const shopRepository = manager.getRepository(Shop);

      const seller = await sellerRepository.findOne({
        where: { id: sellerId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!seller) {
        throw new NotFoundException('Seller not found.');
      }

      if (seller.status !== SellerStatus.DISABLED) {
        throw new BadRequestException('Only disabled sellers can be removed.');
      }

      const shops = await shopRepository.find({
        where: { seller: { id: sellerId } },
      });

      seller.status = SellerStatus.REMOVED;
      seller.approved = false;
      seller.remove_reason = reason;

      await sellerRepository.save(seller);

      for (const shop of shops) {
        shop.status = ShopStatus.INACTIVE;
        shop.disabled_by = DisabledBy.ADMIN;
      }

      if (shops.length > 0) {
        await shopRepository.save(shops);
      }

      this.logger.log(
        `Seller ${sellerId} permanently removed by admin. ${shops.length} associated shop(s) deactivated.`,
      );

      return {
        success: true,
        message: 'Seller removed successfully.',
        data: {
          seller_id: seller.id,
          status: seller.status,
          remove_reason: seller.remove_reason,
          deactivated_shops: shops.length,
        },
      };
    });
  }

  // APPROVE SELLER APPLICATION
  async approveApplication(sellerId: string) {
    const result = await this.dataSource.transaction(async (manager) => {
      const sellerRepository = manager.getRepository(Seller);
      const shopRepository = manager.getRepository(Shop);

      const seller = await sellerRepository.findOne({
        where: { id: sellerId },
        relations: ['shops', 'user'],
      });

      if (!seller) {
        throw new NotFoundException('Seller application was not found.');
      }

      if (seller.status !== SellerStatus.PENDING) {
        throw new ConflictException(
          `Only pending seller applications can be approved. Current status: ${seller.status}.`,
        );
      }

      if (!seller.shops?.length) {
        throw new ConflictException(
          'This seller cannot be approved because no shop is associated with the application.',
        );
      }

      // Update seller
      seller.status = SellerStatus.APPROVED;
      seller.approved = true;
      seller.rejection_reason = null;

      const savedSeller = await sellerRepository.save(seller);

      // Activate associated shops
      for (const shop of seller.shops) {
        shop.status = ShopStatus.ACTIVE;
        await shopRepository.save(shop);
      }

      return {
        response: {
          success: true,
          message:
            'Seller application approved and shop activated successfully.',

          data: {
            seller: {
              id: savedSeller.id,
              business_name: savedSeller.business_name,
              status: savedSeller.status,
              approved: savedSeller.approved,
            },

            shops: seller.shops.map((shop) => ({
              id: shop.id,
              name: shop.name,
              status: ShopStatus.ACTIVE,
            })),
          },
        },

        // Approval email data
        email: {
          email: seller.user.email,
          businessName: seller.business_name,
          submittedAt: seller.created_at.toISOString(),
        },
      };
    });

    // Send approval email AFTER transaction commits
    try {
      this.logger.log(`Sending seller approval email to ${result.email.email}`);

      await this.mailService.sendSellerApprovalEmail(result.email);

      this.logger.log(
        `Seller approval email accepted for ${result.email.email}`,
      );
    } catch (error) {
      this.logger.error(
        `Seller approval email failed for ${result.email.email}`,
        error instanceof Error ? error.stack : undefined,
      );
    }

    return result.response;
  }

  // REJECT SELLER APPLICATION
  async rejectApplication(sellerId: string, reason: string) {
    const result = await this.dataSource.transaction(async (manager) => {
      const sellerRepository = manager.getRepository(Seller);

      const seller = await sellerRepository.findOne({
        where: { id: sellerId },
        relations: ['user'],
      });

      if (!seller) {
        throw new NotFoundException('Seller application was not found.');
      }

      if (seller.status !== SellerStatus.PENDING) {
        throw new ConflictException(
          `Only pending seller applications can be rejected. Current status: ${seller.status}.`,
        );
      }

      // Update seller
      seller.status = SellerStatus.REJECTED;
      seller.approved = false;
      seller.rejection_reason = reason.trim();

      const savedSeller = await sellerRepository.save(seller);

      return {
        response: {
          success: true,
          message: 'Seller application rejected successfully.',

          data: {
            id: savedSeller.id,
            business_name: savedSeller.business_name,
            status: savedSeller.status,
            approved: savedSeller.approved,
            rejection_reason: savedSeller.rejection_reason,
          },
        },

        // Rejection email data
        email: {
          email: seller.user.email,
          businessName: seller.business_name,
          reason: savedSeller.rejection_reason ?? reason.trim(),
          submittedAt: seller.created_at.toISOString(),
        },
      };
    });

    // Send rejection email AFTER transaction commits
    try {
      this.logger.log(
        `Sending seller rejection email to ${result.email.email}`,
      );

      await this.mailService.sendSellerRejectionEmail(result.email);

      this.logger.log(
        `Seller rejection email accepted for ${result.email.email}`,
      );
    } catch (error) {
      this.logger.error(
        `Seller rejection email failed for ${result.email.email}`,
        error instanceof Error ? error.stack : undefined,
      );
    }

    return result.response;
  }

  //====================================================//
  //SHOP MANAGEMENT
  //====================================================//

  // LIST ALL SHOPS
  async listShops(query: AdminShopsQueryDto) {
    const shopRepository = this.dataSource.getRepository(Shop);

    const queryBuilder = shopRepository
      .createQueryBuilder('shop')
      .innerJoinAndSelect('shop.seller', 'seller')
      .innerJoinAndSelect('seller.user', 'user')
      .leftJoinAndSelect('shop.shopCategory', 'shopCategory');

    if (query.status) {
      queryBuilder.andWhere('shop.status = :status', {
        status: query.status,
      });
    }

    const result = await this.paginationProvider.paginate(queryBuilder, query, {
      searchFields: [
        'shop.name',
        'shop.city',
        'seller.business_name',
        'seller.business_email',
        'user.name',
        'user.email',
      ],
      allowedSortFields: [
        'shop.created_at',
        'shop.name',
        'shop.city',
        'shop.status',
      ],
      defaultSortField: 'shop.created_at',
      secondarySortField: 'shop.id',
    });

    this.logger.log('Admin fetched shops listing.');

    return {
      success: true,
      data: result.data.map((shop) => ({
        id: shop.id,
        name: shop.name,
        logo_url: shop.logo_url,
        city: shop.city,
        status: shop.status,
        created_at: shop.created_at,
        disabled_by: shop.disabled_by,

        // NEW SHOP CATEGORY FIELDS
        custom_category_name: shop.custom_category_name,

        shopCategory: shop.shopCategory
          ? {
              id: shop.shopCategory.id,
              name: shop.shopCategory.name,
            }
          : null,

        seller: {
          id: shop.seller.id,
          business_name: shop.seller.business_name,
          business_email: shop.seller.business_email,
          name: shop.seller.user.name,
          email: shop.seller.user.email,
        },
      })),
      meta: result.meta,
    };
  }

  // GET SHOP DETAILS
  async getShopDetails(shopId: string) {
    const shopRepository = this.dataSource.getRepository(Shop);

    const shop = await shopRepository.findOne({
      where: { id: shopId },
      relations: ['seller', 'seller.user', 'shopCategory'],
    });

    if (!shop) {
      throw new NotFoundException('Shop not found.');
    }

    this.logger.log(`Admin fetched details for shop ${shopId}.`);

    return {
      success: true,
      data: {
        id: shop.id,
        name: shop.name,
        description: shop.description,

        // SHOP CATEGORY
        custom_category_name: shop.custom_category_name,

        shopCategory: shop.shopCategory
          ? {
              id: shop.shopCategory.id,
              name: shop.shopCategory.name,
            }
          : null,

        logo_url: shop.logo_url,
        cover_image_url: shop.cover_image_url,
        address: shop.address,
        city: shop.city,
        contact_phone: shop.contact_phone,
        contact_email: shop.contact_email,
        opening_hours: shop.opening_hours,
        delivery_information: shop.delivery_information,
        status: shop.status,
        disabled_by: shop.disabled_by,
        created_at: shop.created_at,
        updated_at: shop.updated_at,

        seller: {
          id: shop.seller.id,
          business_name: shop.seller.business_name,
          business_email: shop.seller.business_email,
          business_phone: shop.seller.business_phone,
          business_address: shop.seller.business_address,
          city: shop.seller.city,
          status: shop.seller.status,
          approved: shop.seller.approved,
          created_at: shop.seller.created_at,
          updated_at: shop.seller.updated_at,

          user: {
            id: shop.seller.user.id,
            name: shop.seller.user.name,
            email: shop.seller.user.email,
            profile_pic: shop.seller.user.profile_pic,
            is_email_verified: shop.seller.user.is_email_verified,
            status: shop.seller.user.status,
            created_at: shop.seller.user.created_at,
            updated_at: shop.seller.user.updated_at,
          },
        },
      },
    };
  }

  // UPDATE SHOP STATUS
  async updateShopStatus(shopId: string, dto: UpdateAdminShopStatusDto) {
    const shopRepository = this.dataSource.getRepository(Shop);

    const shop = await shopRepository.findOne({
      where: { id: shopId },
    });

    if (!shop) {
      throw new NotFoundException('Shop not found.');
    }

    shop.status = dto.status;

    shop.disabled_by =
      dto.status === ShopStatus.ACTIVE ? null : DisabledBy.ADMIN;

    const updatedShop = await shopRepository.save(shop);

    this.logger.log(`Admin updated shop ${shopId} status to ${dto.status}.`);

    return {
      success: true,
      message: 'Shop status updated successfully.',
      data: {
        id: updatedShop.id,
        name: updatedShop.name,
        status: updatedShop.status,
        disabled_by: updatedShop.disabled_by,
      },
    };
  }

  //====================================================
  //
  //  USER MANAGEMENT (CUSTOMERS)
  //
  //====================================================

  // GET ALL CUSTOMERS
  async listCustomers(query: AdminCustomersQueryDto) {
    const queryBuilder = this.dataSource
      .getRepository(User)
      .createQueryBuilder('user')
      .select([
        'user.id',
        'user.name',
        'user.email',
        'user.profile_pic',
        'user.role',
        'user.status',
        'user.is_email_verified',
        'user.created_at',
        'user.last_login_at',
      ])
      .where('user.role = :role', {
        role: UserRole.CUSTOMER,
      });

    // Status filter
    if (query.status) {
      queryBuilder.andWhere('user.status = :status', {
        status: query.status,
      });
    }

    const result = await this.paginationProvider.paginate(queryBuilder, query, {
      searchFields: ['user.name', 'user.email'],
      allowedSortFields: [
        'user.created_at',
        'user.name',
        'user.email',
        'user.status',
        'user.last_login_at',
      ],
      defaultSortField: 'user.created_at',
    });

    this.logger.log('Admin fetched customer listing.');

    return {
      success: true,
      data: result.data.map((customer) => ({
        id: customer.id,
        name: customer.name,
        email: customer.email,
        profile_pic: customer.profile_pic,
        role: customer.role,
        status: customer.status,
        is_email_verified: customer.is_email_verified,
        created_at: customer.created_at,
        last_login_at: customer.last_login_at,
      })),
      meta: result.meta,
    };
  }

  // GET CUSTOMER DETAILS
  async getCustomerDetails(customerId: string) {
    const userRepository = this.dataSource.getRepository(User);

    const user = await userRepository.findOne({
      where: {
        id: customerId,
        role: UserRole.CUSTOMER,
      },
      relations: ['customer', 'customer.addresses'],
    });

    if (!user) {
      throw new NotFoundException('Customer not found.');
    }

    const customer = user.customer;

    if (!customer) {
      throw new NotFoundException('Customer profile not found.');
    }

    this.logger.log(`Admin fetched details for customer ${customerId}.`);

    return {
      success: true,
      data: {
        account: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          status: user.status,
          profile_pic: user.profile_pic,
          is_email_verified: user.is_email_verified,
          created_at: user.created_at,
          updated_at: user.updated_at,
          last_login_at: user.last_login_at,
        },

        customer: {
          id: customer.id,
          full_name: customer.full_name,
          phone: customer.phone,
          created_at: customer.created_at,
          updated_at: customer.updated_at,
        },

        addresses: (customer.addresses ?? []).map((address) => ({
          id: address.id,
          full_name: address.full_name,
          phone: address.phone,
          address_line: address.address_line,
          city: address.city,
          postal_code: address.postal_code,
          is_default: address.is_default,
          created_at: address.created_at,
          updated_at: address.updated_at,
        })),

        orders: [],
      },
    };
  }

  // UPDATE CUSTOMER PROFILE PICTURE
  async updateCustomerProfilePicture(
    customerId: string,
    file: UploadedImageFile,
  ) {
    const userRepository = this.dataSource.getRepository(User);

    const user = await userRepository.findOne({
      where: {
        id: customerId,
        role: UserRole.CUSTOMER,
      },
    });

    if (!user) {
      throw new NotFoundException('Customer not found.');
    }

    const oldPublicId = user.profile_pic_public_id;

    // Upload new profile picture
    const uploadedImage = await this.cloudinaryUploadService.uploadImage(
      file,
      'PROFILE_IMAGES',
    );

    user.profile_pic = uploadedImage.url;
    user.profile_pic_public_id = uploadedImage.publicId;

    try {
      await userRepository.save(user);
    } catch (error) {
      // Delete newly uploaded image if database update fails
      await this.cloudinaryUploadService.deleteImage(uploadedImage.publicId);

      throw error;
    }

    // Delete previous image after successful database update
    if (oldPublicId) {
      try {
        await this.cloudinaryUploadService.deleteImage(oldPublicId);
      } catch (error) {
        this.logger.error(
          `Failed to delete previous profile picture for customer ${customerId}.`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }

    try {
      await this.mailService.sendCustomerProfilePictureNotification({
        email: user.email,
        name: user.name,
        action: 'UPDATED',
      });
    } catch (error) {
      this.logger.error(
        `Profile picture update notification failed for customer ${customerId}.`,
        error instanceof Error ? error.stack : undefined,
      );
    }

    this.logger.log(
      `Admin updated profile picture for customer ${customerId}.`,
    );

    return {
      success: true,
      message: 'Customer profile picture updated successfully.',
      data: {
        customer_id: user.id,
        profile_pic: user.profile_pic,
      },
    };
  }

  // REMOVE CUSTOMER PROFILE PICTURE
  async removeCustomerProfilePicture(customerId: string) {
    const userRepository = this.dataSource.getRepository(User);

    const user = await userRepository.findOne({
      where: {
        id: customerId,
        role: UserRole.CUSTOMER,
      },
    });

    if (!user) {
      throw new NotFoundException('Customer not found.');
    }

    if (!user.profile_pic) {
      throw new BadRequestException(
        'Customer does not have a profile picture.',
      );
    }

    const oldPublicId = user.profile_pic_public_id;

    // Remove picture reference from database
    user.profile_pic =
      'https://res.cloudinary.com/dk6pkgyak/image/upload/v1761949436/default-avatar_e2tpup.jpg';

    user.profile_pic_public_id = null;

    await userRepository.save(user);

    // Delete image from Cloudinary
    if (oldPublicId) {
      try {
        await this.cloudinaryUploadService.deleteImage(oldPublicId);
      } catch (error) {
        this.logger.error(
          `Failed to delete profile picture from Cloudinary for customer ${customerId}.`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }

    try {
      await this.mailService.sendCustomerProfilePictureNotification({
        email: user.email,
        name: user.name,
        action: 'REMOVED',
      });
    } catch (error) {
      this.logger.error(
        `Profile picture removal notification failed for customer ${customerId}.`,
        error instanceof Error ? error.stack : undefined,
      );
    }

    this.logger.log(
      `Admin removed profile picture for customer ${customerId}.`,
    );

    return {
      success: true,
      message: 'Customer profile picture removed successfully.',
      data: {
        customer_id: user.id,
        profile_pic: user.profile_pic,
      },
    };
  }

  // UPDATE CUSTOMER ACCOUNT STATUS

  async updateCustomerStatus(customerId: string, dto: UpdateCustomerStatusDto) {
    const userRepository = this.dataSource.getRepository(User);

    const user = await userRepository.findOne({
      where: {
        id: customerId,
        role: UserRole.CUSTOMER,
      },
    });

    if (!user) {
      throw new NotFoundException('Customer not found.');
    }

    const previousStatus = user.status;
    const statusChanged = previousStatus !== dto.status;

    user.status = dto.status;
    user.status_reason = dto.reason?.trim() || null;

    await userRepository.save(user);

    // Send email only when account status actually changes.
    if (statusChanged) {
      try {
        await this.mailService.sendCustomerAccountStatusNotification({
          email: user.email,
          name: user.name,
          previousStatus,
          newStatus: user.status,
          reason: user.status_reason,
        });

        this.logger.log(
          `Account status notification sent for customer ${customerId}.`,
        );
      } catch (error) {
        this.logger.error(
          `Account status notification failed for customer ${customerId}.`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    }

    this.logger.log(
      `Admin updated customer ${customerId} status to ${dto.status}.`,
    );

    return {
      success: true,
      message: 'Customer account status updated successfully.',
      data: {
        customer_id: user.id,
        status: user.status,
        status_reason: user.status_reason,
      },
    };
  }
}
