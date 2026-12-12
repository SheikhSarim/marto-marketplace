import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Not, Repository } from 'typeorm';

import { ProductTag } from './entities/product-tag.entity';
import { ProductTagStatus } from '../../common/enums/product-tag-status.enum';
import { CreateProductTagDto } from './dto/create-product-tag.dto';
import { UpdateProductTagDto } from './dto/update-product-tag.dto';
import { UpdateProductTagStatusDto } from './dto/update-product-tag-status.dto';
import { DataSource } from 'typeorm';
import { CreateBulkProductTagsDto } from './dto/create-bulk-product-tags.dto';
import { CategoryStatus } from 'src/common/enums/category-status.enum';
import { ProductCategoryScope } from 'src/common/enums/product-category-scope.enum';
import { Category } from '../categories/entities/category.entity';
import { CategoryTag } from './entities/category-tag.entity';
import { UpdateCategoryProductTagsDto } from './dto/update-category-product-tags.dto';

@Injectable()
export class ProductTagsService {
  constructor(
    @InjectRepository(ProductTag)
    private readonly productTagRepository: Repository<ProductTag>,

    private readonly dataSource: DataSource,
  ) {}

  private slugify(value: string): string {
    return value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  private async generateUniqueSlug(
    name: string,
    excludeId?: string,
  ): Promise<string> {
    const baseSlug = this.slugify(name);

    if (!baseSlug) {
      throw new ConflictException('Tag name must contain letters or numbers.');
    }

    let slug = baseSlug;
    let suffix = 2;

    while (true) {
      const query = this.productTagRepository
        .createQueryBuilder('tag')
        .where('tag.slug = :slug', { slug });

      if (excludeId) {
        query.andWhere('tag.id != :excludeId', { excludeId });
      }

      if (!(await query.getOne())) {
        return slug;
      }

      slug = `${baseSlug}-${suffix++}`;
    }
  }

  async createBulk(dto: CreateBulkProductTagsDto) {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(ProductTag);

      const existingTags = await repository.find({
        select: ['name', 'slug'],
      });

      const existingNames = new Set(
        existingTags.map((tag) => tag.name.trim().toLowerCase()),
      );

      const usedSlugs = new Set(existingTags.map((tag) => tag.slug));

      const createdTags: Partial<ProductTag>[] = [];
      const skippedTags: {
        name: string;
        reason: string;
      }[] = [];

      for (const item of dto.tags) {
        const name = item.name.trim();
        const normalizedName = name.toLowerCase();

        if (!name) {
          skippedTags.push({
            name: item.name,
            reason: 'Tag name cannot be empty.',
          });
          continue;
        }

        if (existingNames.has(normalizedName)) {
          skippedTags.push({
            name,
            reason: 'Tag already exists.',
          });
          continue;
        }

        const baseSlug = this.slugify(name);

        if (!baseSlug) {
          skippedTags.push({
            name,
            reason: 'Tag name must contain letters or numbers.',
          });
          continue;
        }

        let slug = baseSlug;
        let suffix = 2;

        while (usedSlugs.has(slug)) {
          slug = `${baseSlug}-${suffix++}`;
        }

        createdTags.push({
          name,
          slug,
          status: ProductTagStatus.ACTIVE,
        });

        // Prevent duplicate names/slugs within the same request.
        existingNames.add(normalizedName);
        usedSlugs.add(slug);
      }

      const savedTags = createdTags.length
        ? await repository.save(repository.create(createdTags))
        : [];

      return {
        success: true,
        message: 'Bulk product tag creation completed.',
        data: {
          totalRequested: dto.tags.length,
          totalCreated: savedTags.length,
          totalSkipped: skippedTags.length,
          created: savedTags,
          skipped: skippedTags,
        },
      };
    });
  }

  async create(dto: CreateProductTagDto) {
    const name = dto.name.trim();
    const slug = await this.generateUniqueSlug(name);

    const tag = this.productTagRepository.create({
      name,
      slug,
      status: ProductTagStatus.ACTIVE,
    });

    const savedTag = await this.productTagRepository.save(tag);

    return {
      success: true,
      message: 'Product tag created successfully.',
      data: savedTag,
    };
  }

  private async getPlatformCategoryForTags(categoryId: string) {
    const categoryRepository = this.dataSource.getRepository(Category);

    const category = await categoryRepository.findOne({
      where: {
        id: categoryId,
        scope: ProductCategoryScope.PLATFORM,
        shop: IsNull(),
      },
    });

    if (!category || category.status === CategoryStatus.REMOVED) {
      throw new NotFoundException('Platform category not found.');
    }

    return category;
  }

  async findCategoryAssignments(categoryId: string) {
    const category = await this.getPlatformCategoryForTags(categoryId);

    const assignments = await this.dataSource.getRepository(CategoryTag).find({
      where: { category_id: category.id },
      relations: { tag: true },
      order: { created_at: 'ASC' },
    });

    return {
      success: true,
      message: 'Category product tags fetched successfully.',
      data: {
        category: {
          id: category.id,
          name: category.name,
          slug: category.slug,
        },
        tags: assignments.map(({ tag }) => ({
          id: tag.id,
          name: tag.name,
          slug: tag.slug,
          status: tag.status,
        })),
      },
    };
  }

  async updateCategoryAssignments(
    categoryId: string,
    dto: UpdateCategoryProductTagsDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const categoryRepository = manager.getRepository(Category);
      const categoryTagRepository = manager.getRepository(CategoryTag);
      const productTagRepository = manager.getRepository(ProductTag);

      const category = await categoryRepository.findOne({
        where: {
          id: categoryId,
          scope: ProductCategoryScope.PLATFORM,
          shop: IsNull(),
        },
      });

      if (!category || category.status === CategoryStatus.REMOVED) {
        throw new NotFoundException('Platform category not found.');
      }

      const tagIds = [...new Set(dto.tagIds)];

      const validTags = tagIds.length
        ? await productTagRepository.find({
            where: {
              id: In(tagIds),
              status: Not(ProductTagStatus.REMOVED),
            },
          })
        : [];

      if (validTags.length !== tagIds.length) {
        throw new BadRequestException(
          'One or more product tags are invalid or have been removed.',
        );
      }

      await categoryTagRepository.delete({
        category_id: category.id,
      });

      if (tagIds.length > 0) {
        const assignments = tagIds.map((tagId) =>
          categoryTagRepository.create({
            category_id: category.id,
            tag_id: tagId,
          }),
        );

        await categoryTagRepository.save(assignments);
      }

      return {
        success: true,
        message: 'Category product tag assignments updated successfully.',
        data: {
          category: {
            id: category.id,
            name: category.name,
            slug: category.slug,
          },
          assignedTags: validTags.map((tag) => ({
            id: tag.id,
            name: tag.name,
            slug: tag.slug,
            status: tag.status,
          })),
          totalAssigned: validTags.length,
        },
      };
    });
  }

  async findAll(status?: ProductTagStatus) {
    const query = this.productTagRepository
      .createQueryBuilder('tag')
      .orderBy('tag.created_at', 'DESC');

    if (status) {
      query.andWhere('tag.status = :status', { status });
    } else {
      query.andWhere('tag.status != :removed', {
        removed: ProductTagStatus.REMOVED,
      });
    }

    const tags = await query.getMany();

    return {
      success: true,
      data: tags,
    };
  }

  async findOne(id: string) {
    const tag = await this.productTagRepository.findOne({
      where: { id },
    });

    if (!tag || tag.status === ProductTagStatus.REMOVED) {
      throw new NotFoundException('Product tag not found.');
    }

    return {
      success: true,
      data: tag,
    };
  }

  async update(id: string, dto: UpdateProductTagDto) {
    const tag = await this.productTagRepository.findOne({
      where: { id },
    });

    if (!tag || tag.status === ProductTagStatus.REMOVED) {
      throw new NotFoundException('Product tag not found.');
    }

    if (dto.name !== undefined) {
      const name = dto.name.trim();
      const slug = await this.generateUniqueSlug(name, id);

      tag.name = name;
      tag.slug = slug;
    }

    const updatedTag = await this.productTagRepository.save(tag);

    return {
      success: true,
      message: 'Product tag updated successfully.',
      data: updatedTag,
    };
  }

  async updateStatus(id: string, dto: UpdateProductTagStatusDto) {
    const tag = await this.productTagRepository.findOne({
      where: { id },
    });

    if (!tag || tag.status === ProductTagStatus.REMOVED) {
      throw new NotFoundException('Product tag not found.');
    }

    tag.status = dto.status;

    const updatedTag = await this.productTagRepository.save(tag);

    return {
      success: true,
      message: 'Product tag status updated successfully.',
      data: updatedTag,
    };
  }

  async findAvailableTagsForSeller(categoryId: string) {
    const category = await this.dataSource
      .getRepository(Category)
      .createQueryBuilder('category')
      .where('category.id = :categoryId', { categoryId })
      .andWhere('category.scope = :scope', {
        scope: ProductCategoryScope.PLATFORM,
      })
      .andWhere('category.status = :status', {
        status: CategoryStatus.ACTIVE,
      })
      .andWhere('category.shop_id IS NULL')
      .getOne();

    if (!category) {
      throw new NotFoundException('Active platform category not found.');
    }

    const [assignments, totalAvailable] = await this.dataSource
      .getRepository(CategoryTag)
      .createQueryBuilder('categoryTag')
      .innerJoinAndSelect('categoryTag.tag', 'tag')
      .where('categoryTag.category_id = :categoryId', {
        categoryId,
      })
      .andWhere('tag.status = :tagStatus', {
        tagStatus: ProductTagStatus.ACTIVE,
      })
      .orderBy('categoryTag.created_at', 'ASC')
      .addOrderBy('tag.name', 'ASC')
      .take(12)
      .getManyAndCount();

    const tags = assignments.map(({ tag }) => ({
      id: tag.id,
      name: tag.name,
      slug: tag.slug,
    }));

    return {
      success: true,
      message: 'Available product tags fetched successfully.',
      data: {
        category: {
          id: category.id,
          name: category.name,
          slug: category.slug,
        },
        tags,
        totalAvailable,
        returnedCount: tags.length,
        initialVisibleCount: 5,
        maxSelectable: 5,
        maxAvailable: 12,
        hasMore: tags.length > 5,
        hasMoreBeyondLimit: totalAvailable > 12,
      },
    };
  }
}
