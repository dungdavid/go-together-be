import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Perspective } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePlaceDto } from './dto/create-place.dto';
import { UpdatePlaceDto } from './dto/update-place.dto';
import { ListPlacesQueryDto } from './dto/list-places-query.dto';
import { placeWithRelationsArgs, PlaceWithRelations } from './place-with-relations';
import { PaginatedResult } from '../common/paginated-result';
import { PlaceStats } from './place-stats';

@Injectable()
export class PlacesService {
  constructor(private readonly prisma: PrismaService) {}

  create(dto: CreatePlaceDto, userId: string): Promise<PlaceWithRelations> {
    return this.prisma.place.create({
      data: {
        userId,
        name: dto.name,
        lat: dto.lat,
        lng: dto.lng,
        region: dto.region,
        visitedAt: dto.visitedAt ? new Date(dto.visitedAt) : undefined,
        coverPhotoUrl: dto.coverPhotoUrl,
        coverPhotoPosition: dto.coverPhotoPosition,
        notes: dto.notes,
        perspective: dto.perspective,
        privacy: dto.privacy,
      },
      ...placeWithRelationsArgs,
    });
  }

  async findAllForUser(
    userId: string | undefined,
    query: ListPlacesQueryDto,
  ): Promise<PaginatedResult<PlaceWithRelations>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const ownershipFilter = userId ? { userId } : { privacy: 'public' as const };
    const where = { ...ownershipFilter, ...(query.perspective ? { perspective: query.perspective } : {}) };

    const [data, total] = await Promise.all([
      this.prisma.place.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        ...placeWithRelationsArgs,
      }),
      this.prisma.place.count({ where }),
    ]);

    return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async getStats(userId: string): Promise<PlaceStats> {
    const [perspectiveGroups, regionGroups] = await Promise.all([
      this.prisma.place.groupBy({
        by: ['perspective'],
        where: { userId },
        orderBy: { perspective: 'asc' },
        _count: true,
      }),
      this.prisma.place.groupBy({
        by: ['region'],
        where: { userId },
        orderBy: { region: 'asc' },
        _count: true,
      }),
    ]);

    const perspective: Record<Perspective, number> = { shared: 0, partnerA: 0, partnerB: 0 };
    for (const group of perspectiveGroups) {
      perspective[group.perspective] = group._count;
    }

    const region = regionGroups.map((group) => ({ region: group.region, count: group._count }));

    return { perspective, region };
  }

  async findOne(id: string): Promise<PlaceWithRelations> {
    const place = await this.prisma.place.findUnique({ where: { id }, ...placeWithRelationsArgs });
    if (!place) {
      throw new NotFoundException(`Place #${id} not found`);
    }
    return place;
  }

  async findOneForViewer(id: string, viewerId?: string): Promise<PlaceWithRelations> {
    const place = await this.findOne(id);
    if (place.privacy === 'private' && place.userId !== viewerId) {
      throw new NotFoundException(`Place #${id} not found`);
    }
    return place;
  }

  async assertOwner(placeId: string, userId: string): Promise<PlaceWithRelations> {
    const place = await this.findOne(placeId);
    if (place.userId !== userId) {
      throw new ForbiddenException(`Place #${placeId} does not belong to the current user`);
    }
    return place;
  }

  async update(id: string, dto: UpdatePlaceDto, userId: string): Promise<PlaceWithRelations> {
    await this.assertOwner(id, userId);
    return this.prisma.place.update({
      where: { id },
      data: {
        name: dto.name,
        lat: dto.lat,
        lng: dto.lng,
        region: dto.region,
        visitedAt: dto.visitedAt ? new Date(dto.visitedAt) : undefined,
        coverPhotoUrl: dto.coverPhotoUrl,
        coverPhotoPosition: dto.coverPhotoPosition,
        notes: dto.notes,
        perspective: dto.perspective,
        privacy: dto.privacy,
      },
      ...placeWithRelationsArgs,
    });
  }

  async remove(id: string, userId: string): Promise<void> {
    await this.assertOwner(id, userId);
    await this.prisma.place.delete({ where: { id } });
  }
}
