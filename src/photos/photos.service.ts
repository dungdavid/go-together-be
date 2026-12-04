import { Injectable, NotFoundException } from '@nestjs/common';
import { Photo } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PlacesService } from '../places/places.service';
import { CreatePhotoDto } from './dto/create-photo.dto';
import { UpdatePhotoDto } from './dto/update-photo.dto';

@Injectable()
export class PhotosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly placesService: PlacesService,
  ) {}

  async create(placeId: string, dto: CreatePhotoDto, userId: string): Promise<Photo> {
    await this.placesService.assertOwner(placeId, userId);
    return this.prisma.photo.create({ data: { placeId, url: dto.url, caption: dto.caption } });
  }

  async findAllForPlace(placeId: string, viewerId?: string): Promise<Photo[]> {
    await this.placesService.findOneForViewer(placeId, viewerId);
    return this.prisma.photo.findMany({ where: { placeId } });
  }

  async findOne(id: string): Promise<Photo> {
    const photo = await this.prisma.photo.findUnique({ where: { id } });
    if (!photo) {
      throw new NotFoundException(`Photo #${id} not found`);
    }
    return photo;
  }

  async update(id: string, dto: UpdatePhotoDto, userId: string): Promise<Photo> {
    const photo = await this.findOne(id);
    await this.placesService.assertOwner(photo.placeId, userId);
    return this.prisma.photo.update({ where: { id }, data: dto });
  }

  async remove(id: string, userId: string): Promise<void> {
    const photo = await this.findOne(id);
    await this.placesService.assertOwner(photo.placeId, userId);
    await this.prisma.photo.delete({ where: { id } });
  }
}
