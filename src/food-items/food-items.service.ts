import { Injectable, NotFoundException } from '@nestjs/common';
import { FoodItem } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PlacesService } from '../places/places.service';
import { CreateFoodItemDto } from './dto/create-food-item.dto';
import { UpdateFoodItemDto } from './dto/update-food-item.dto';

@Injectable()
export class FoodItemsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly placesService: PlacesService,
  ) {}

  async create(placeId: string, dto: CreateFoodItemDto, userId: string): Promise<FoodItem> {
    await this.placesService.assertOwner(placeId, userId);
    return this.prisma.foodItem.create({
      data: { placeId, name: dto.name, notes: dto.notes, rating: dto.rating, photoUrl: dto.photoUrl },
    });
  }

  async findAllForPlace(placeId: string, viewerId?: string): Promise<FoodItem[]> {
    await this.placesService.findOneForViewer(placeId, viewerId);
    return this.prisma.foodItem.findMany({ where: { placeId } });
  }

  async findOne(id: string): Promise<FoodItem> {
    const item = await this.prisma.foodItem.findUnique({ where: { id } });
    if (!item) {
      throw new NotFoundException(`Food item #${id} not found`);
    }
    return item;
  }

  async update(id: string, dto: UpdateFoodItemDto, userId: string): Promise<FoodItem> {
    const item = await this.findOne(id);
    await this.placesService.assertOwner(item.placeId, userId);
    return this.prisma.foodItem.update({ where: { id }, data: dto });
  }

  async remove(id: string, userId: string): Promise<void> {
    const item = await this.findOne(id);
    await this.placesService.assertOwner(item.placeId, userId);
    await this.prisma.foodItem.delete({ where: { id } });
  }
}
