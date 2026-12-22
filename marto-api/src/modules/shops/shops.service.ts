import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Product } from '../products/entities/product.entity';
import { PaginationProvider } from '../../common/providers/pagination.provider';
import { PublicShopsQueryDto } from './dto/public-shops-query.dto';
import { ShippingCompaniesService } from '../shipping-companies/shipping-companies.service';

import { Shop } from './entities/shop.entity';
import { UpdateShopDto } from './dto/update-shop.dto';

import { BadRequestException } from '@nestjs/common';

import {
  CloudinaryUploadService,
  UploadedCloudinaryImage,
} from '../../common/uploads/cloudinary-upload.service';

import { CLOUDINARY_FOLDERS } from '../../common/uploads/path.constants';
import { UploadedImageFile } from '../../common/uploads/upload-file.type';
import { ShopStatus } from 'src/common/enums/shop-status.enum';
import { DisabledBy } from 'src/common/enums/disable-by.enum';
import { UpdateShopStatusDto } from './dto/update-shop-status.dto';
import { ShopCategory } from '../shop-categories/entities/shop-category.entity';
import { ShopCategoryStatus } from 'src/common/enums/shop-category-status.enum';
import { SellerStatus } from 'src/common/enums/seller-status.enum';

@Injectable()
export class ShopsService {
  constructor(
    @InjectRepository(Shop)
    private readonly shopRepository: Repository<Shop>,

    @InjectRepository(ShopCategory)
    private readonly shopCategoryRepository: Repository<ShopCategory>,

    private readonly cloudinaryUploadService: CloudinaryUploadService,
    private readonly paginationProvider: PaginationProvider,
    private readonly shippingCompaniesService: ShippingCompaniesService,
  ) {}

  // PUBLIC STOREFRONT DIRECTORY
  async findPublicShops(query: PublicShopsQueryDto) {
    const queryBuilder = this.shopRepository
      .createQueryBuilder('shop')
      .innerJoin('shop.seller', 'seller')
      .innerJoinAndSelect('shop.shopCategory', 'shopCategory')
      .where('shop.status = :shopStatus', { shopStatus: ShopStatus.ACTIVE })
      .andWhere('seller.status = :sellerStatus', {
        sellerStatus: SellerStatus.APPROVED,
      })
      .andWhere('seller.approved = :approved', { approved: true })
      .andWhere('shopCategory.status = :categoryStatus', {
        categoryStatus: ShopCategoryStatus.ACTIVE,
      });

    if (query.shopCategoryId) {
      queryBuilder.andWhere('shopCategory.id = :shopCategoryId', {
        shopCategoryId: query.shopCategoryId,
      });
    }

    if (query.featured !== undefined) {
      queryBuilder.andWhere('shop.is_featured = :featured', {
        featured: query.featured,
      });
    }

    const result = await this.paginationProvider.paginate(queryBuilder, query, {
      searchFields: [
        'shop.name',
        'shop.city',
        'shopCategory.name',
        'shop.custom_category_name',
      ],
      allowedSortFields: [
        'shop.name',
        'shop.city',
        'shop.created_at',
        'shop.is_featured',
      ],
      defaultSortField: 'shop.is_featured',
      defaultSortOrder: 'DESC',
      secondarySortField: 'shop.created_at',
      secondarySortOrder: 'DESC',
    });

    const shopIds = result.data.map((shop) => shop.id);
    const productCounts = new Map<string, number>();

    if (shopIds.length) {
      const countRows = await this.shopRepository.manager
        .getRepository(Product)
        .createQueryBuilder('product')
        .innerJoin('product.primaryCategory', 'primaryCategory')
        .innerJoin(
          'product.seller',
          'productSeller',
          'productSeller.status = :countSellerStatus AND productSeller.approved = true',
          { countSellerStatus: SellerStatus.APPROVED },
        )
        .select('product.shop_id', 'shopId')
        .addSelect('COUNT(product.id)', 'count')
        .where('product.shop_id IN (:...shopIds)', { shopIds })
        .andWhere('product.status = :activeStatus', { activeStatus: 'ACTIVE' })
        .andWhere('product.stock_quantity > 0')
        .andWhere('primaryCategory.scope = :platformScope', {
          platformScope: 'PLATFORM',
        })
        .andWhere(
          `NOT EXISTS (
          WITH RECURSIVE category_ancestors AS (
            SELECT id, parent_id, status FROM categories WHERE id = product.primary_category_id
            UNION ALL
            SELECT parent_category.id, parent_category.parent_id, parent_category.status
            FROM categories parent_category
            INNER JOIN category_ancestors child_category ON child_category.parent_id = parent_category.id
          )
          SELECT 1 FROM category_ancestors WHERE status != 'ACTIVE'
        )`,
        )
        .andWhere('product.deleted_at IS NULL')
        .groupBy('product.shop_id')
        .getRawMany<{ shopId: string; count: string }>();

      for (const row of countRows)
        productCounts.set(row.shopId, Number(row.count));
    }

    const data = result.data.map((shop) => ({
      id: shop.id,
      name: shop.name,
      description: shop.description,
      city: shop.city,
      logo_url: shop.logo_url ?? null,
      cover_image_url: shop.cover_image_url ?? null,
      is_featured: shop.is_featured,
      shopCategory: shop.shopCategory
        ? { id: shop.shopCategory.id, name: shop.shopCategory.name }
        : null,
      custom_category_name: shop.custom_category_name,
      productCount: productCounts.get(shop.id) ?? 0,
    }));

    return { success: true, data, meta: result.meta };
  }

  // PUBLIC STOREFRONT DETAILS
  async findPublicShopById(shopId: string) {
    const shop = await this.shopRepository.findOne({
      where: {
        id: shopId,
        status: ShopStatus.ACTIVE,
        seller: { status: SellerStatus.APPROVED, approved: true },
        shopCategory: { status: ShopCategoryStatus.ACTIVE },
      },
      relations: { shopCategory: true, seller: true },
    });

    if (!shop) {
      throw new NotFoundException(
        'Storefront not found or not publicly active.',
      );
    }

    const products = await this.shopRepository.manager
      .getRepository(Product)
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.images', 'images')
      .leftJoinAndSelect('product.primaryCategory', 'category')
      .innerJoin(
        'product.seller',
        'productSeller',
        'productSeller.status = :sellerStatus AND productSeller.approved = true',
        { sellerStatus: SellerStatus.APPROVED },
      )
      .where('product.shop_id = :shopId', { shopId })
      .andWhere('product.status = :status', { status: 'ACTIVE' })
      .andWhere('product.stock_quantity > 0')
      .andWhere('category.scope = :scope', { scope: 'PLATFORM' })
      .andWhere(
        `NOT EXISTS (
    WITH RECURSIVE category_ancestors AS (
      SELECT id, parent_id, status
      FROM categories
      WHERE id = product.primary_category_id

      UNION ALL

      SELECT parent_category.id, parent_category.parent_id, parent_category.status
      FROM categories parent_category
      INNER JOIN category_ancestors child_category
        ON child_category.parent_id = parent_category.id
    )
    SELECT 1 FROM category_ancestors
    WHERE status != 'ACTIVE'
  )`,
      )
      .andWhere('product.deleted_at IS NULL')
      .orderBy('product.created_at', 'DESC')
      .getMany();

    const productCount = products.length;

    const shippingResult =
      await this.shippingCompaniesService.getPublicEnabledCompanies();

    return {
      success: true,
      data: {
        id: shop.id,
        name: shop.name,
        description: shop.description ?? null,
        city: shop.city ?? null,
        address: shop.address ?? null,
        contact_phone: shop.contact_phone ?? null,
        contact_email: shop.contact_email ?? null,
        opening_hours: shop.opening_hours ?? null,
        delivery_information: shop.delivery_information ?? null,
        logo_url: shop.logo_url ?? null,
        cover_image_url: shop.cover_image_url ?? null,
        status: shop.status,
        shopCategory: shop.shopCategory
          ? { id: shop.shopCategory.id, name: shop.shopCategory.name }
          : null,
        custom_category_name: shop.custom_category_name ?? null,
        is_featured: shop.is_featured,
        productCount,
        products,
        shipping_options: shippingResult.data,
      },
    };
  }

  // SUPER ADMIN: FEATURE / UNFEATURE STOREFRONT
  async updateStorefrontFeatured(shopId: string, isFeatured: boolean) {
    const shop = await this.shopRepository.findOne({ where: { id: shopId } });
    if (!shop) throw new NotFoundException('Shop not found.');

    shop.is_featured = isFeatured;
    const updated = await this.shopRepository.save(shop);

    return {
      success: true,
      message: `Storefront ${isFeatured ? 'featured' : 'unfeatured'} successfully.`,
      data: {
        id: updated.id,
        name: updated.name,
        is_featured: updated.is_featured,
      },
    };
  }

  private assertSellerApproved(shop: Shop): void {
    const seller = shop.seller;

    if (seller.status === SellerStatus.DISABLED) {
      throw new ForbiddenException(
        'Your seller account has been disabled by the admin. You cannot update your shop until your account is reactivated. Please contact support for assistance.',
      );
    }

    if (seller.status === SellerStatus.REMOVED) {
      throw new ForbiddenException(
        'Your seller account has been permanently removed. You are no longer allowed to update your shop.',
      );
    }

    if (seller.status === SellerStatus.REJECTED) {
      throw new ForbiddenException(
        'Your seller application has been rejected. You cannot update your shop.',
      );
    }

    if (seller.status !== SellerStatus.APPROVED || !seller.approved) {
      throw new ForbiddenException(
        'Your seller application is awaiting admin approval. You cannot update your shop until it is approved.',
      );
    }
  }
  async getMyShop(userId: string) {
    if (!userId) {
      throw new UnauthorizedException('Authenticated user ID is missing.');
    }

    const shop = await this.shopRepository.findOne({
      where: {
        seller: {
          user: {
            id: userId,
          },
        },
      },
      relations: {
        shopCategory: true,
      },
    });

    if (!shop) {
      throw new NotFoundException('Shop not found.');
    }

    return shop;
  }

  async updateMyShop(userId: string, dto: UpdateShopDto) {
    if (!userId) {
      throw new UnauthorizedException('Authenticated user ID is missing.');
    }

    const shop = await this.shopRepository.findOne({
      where: {
        seller: {
          user: {
            id: userId,
          },
        },
      },
      relations: {
        shopCategory: true,
        seller: true,
      },
    });

    if (!shop) {
      throw new NotFoundException('Shop not found.');
    }

    this.assertSellerApproved(shop);

    // Update marketplace-level ShopCategory when a new ID is provided.
    if (dto.shop_category_id !== undefined && dto.shop_category_id !== null) {
      const selectedCategory = await this.shopCategoryRepository.findOne({
        where: {
          id: dto.shop_category_id,
        },
      });

      if (!selectedCategory) {
        throw new NotFoundException('Selected shop category not found.');
      }

      if (selectedCategory.status !== ShopCategoryStatus.ACTIVE) {
        throw new BadRequestException('Selected shop category is not active.');
      }

      const isOtherCategory = selectedCategory.slug.toLowerCase() === 'other';

      if (isOtherCategory) {
        const customCategoryName = dto.custom_category_name?.trim();

        if (!customCategoryName) {
          throw new BadRequestException(
            'Custom category name is required when selecting Other.',
          );
        }

        shop.custom_category_name = customCategoryName;
      } else {
        shop.custom_category_name = null;
      }

      shop.shopCategory = selectedCategory;
    } else if (
      dto.custom_category_name !== undefined &&
      dto.custom_category_name !== null
    ) {
      throw new BadRequestException(
        'Shop category ID is required when updating the custom category name.',
      );
    }

    // Update remaining shop profile fields.
    const { shop_category_id, custom_category_name, ...shopDetails } = dto;

    Object.assign(shop, shopDetails);

    const updatedShop = await this.shopRepository.save(shop);

    return updatedShop;
  }
  async updateMyShopImages(
    userId: string,
    files: {
      logo?: UploadedImageFile[];
      cover_image?: UploadedImageFile[];
    },
  ) {
    if (!userId) {
      throw new UnauthorizedException('Authenticated user ID is missing.');
    }

    if (!files?.logo?.length && !files?.cover_image?.length) {
      throw new BadRequestException(
        'Please provide at least one image: logo or cover_image.',
      );
    }

    const shop = await this.shopRepository.findOne({
      where: {
        seller: {
          user: {
            id: userId,
          },
        },
      },
    });

    if (!shop) {
      throw new NotFoundException('Shop not found.');
    }

    // Keep previous Cloudinary public IDs for cleanup after DB save.
    const previousLogoPublicId = shop.logo_public_id;
    const previousCoverPublicId = shop.cover_image_public_id;

    // Track newly uploaded images for cleanup if something fails.
    const uploadedImages: UploadedCloudinaryImage[] = [];

    try {
      // Upload new logo if provided.
      if (files.logo?.length) {
        const uploadedLogo = await this.cloudinaryUploadService.uploadImage(
          files.logo[0],
          CLOUDINARY_FOLDERS.SHOP_LOGOS,
        );

        uploadedImages.push(uploadedLogo);

        shop.logo_url = uploadedLogo.url;
        shop.logo_public_id = uploadedLogo.publicId;
      }

      // Upload new cover image if provided.
      if (files.cover_image?.length) {
        const uploadedCover = await this.cloudinaryUploadService.uploadImage(
          files.cover_image[0],
          CLOUDINARY_FOLDERS.SHOP_COVERS,
        );

        uploadedImages.push(uploadedCover);

        shop.cover_image_url = uploadedCover.url;
        shop.cover_image_public_id = uploadedCover.publicId;
      }

      // Save updated image details first.
      const updatedShop = await this.shopRepository.save(shop);

      // Delete previous images only after successful database save.
      const oldImagesToDelete: string[] = [];

      if (
        files.logo?.length &&
        previousLogoPublicId &&
        previousLogoPublicId !== shop.logo_public_id
      ) {
        oldImagesToDelete.push(previousLogoPublicId);
      }

      if (
        files.cover_image?.length &&
        previousCoverPublicId &&
        previousCoverPublicId !== shop.cover_image_public_id
      ) {
        oldImagesToDelete.push(previousCoverPublicId);
      }

      await Promise.all(
        oldImagesToDelete.map((publicId) =>
          this.cloudinaryUploadService.deleteImage(publicId),
        ),
      );

      return updatedShop;
    } catch (error) {
      // Remove newly uploaded images if upload or database save fails.
      await Promise.all(
        uploadedImages.map((image) =>
          this.cloudinaryUploadService.deleteImage(image.publicId),
        ),
      );

      throw error;
    }
  }

  async updateMyShopStatus(userId: string, dto: UpdateShopStatusDto) {
    if (!userId) {
      throw new UnauthorizedException('Authenticated user ID is missing.');
    }

    const shop = await this.shopRepository.findOne({
      where: {
        seller: {
          user: {
            id: userId,
          },
        },
      },
      relations: {
        seller: true,
      },
    });

    if (!shop) {
      throw new NotFoundException('Shop not found.');
    }
    this.assertSellerApproved(shop);
    // Seller wants to deactivate the shop.
    if (dto.status === ShopStatus.INACTIVE) {
      if (shop.status !== ShopStatus.ACTIVE) {
        throw new BadRequestException(
          'Only an active shop can be deactivated by the seller.',
        );
      }

      shop.status = ShopStatus.INACTIVE;
      shop.disabled_by = DisabledBy.SELLER;
    }

    // Seller wants to reactivate the shop.
    if (dto.status === ShopStatus.ACTIVE) {
      if (shop.status !== ShopStatus.INACTIVE) {
        throw new BadRequestException(
          'Only an inactive shop can be activated.',
        );
      }

      if (shop.disabled_by !== DisabledBy.SELLER) {
        throw new ForbiddenException(
          'This shop status was managed by the admin. Contact the admin to reactivate your shop.',
        );
      }

      shop.status = ShopStatus.ACTIVE;
      shop.disabled_by = null;
    }

    return this.shopRepository.save(shop);
  }
}
