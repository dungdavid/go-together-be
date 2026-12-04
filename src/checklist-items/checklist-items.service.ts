import { Injectable, NotFoundException } from '@nestjs/common';
import { ChecklistItem } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PlacesService } from '../places/places.service';
import { CreateChecklistItemDto } from './dto/create-checklist-item.dto';
import { UpdateChecklistItemDto } from './dto/update-checklist-item.dto';

@Injectable()
export class ChecklistItemsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly placesService: PlacesService,
  ) {}

  async create(placeId: string, dto: CreateChecklistItemDto, userId: string): Promise<ChecklistItem> {
    await this.placesService.assertOwner(placeId, userId);
    return this.prisma.checklistItem.create({ data: { placeId, label: dto.label } });
  }

  async findAllForPlace(placeId: string, viewerId?: string): Promise<ChecklistItem[]> {
    await this.placesService.findOneForViewer(placeId, viewerId);
    return this.prisma.checklistItem.findMany({ where: { placeId } });
  }

  async findOne(id: string): Promise<ChecklistItem> {
    const item = await this.prisma.checklistItem.findUnique({ where: { id } });
    if (!item) {
      throw new NotFoundException(`Checklist item #${id} not found`);
    }
    return item;
  }

  async update(id: string, dto: UpdateChecklistItemDto, userId: string): Promise<ChecklistItem> {
    const item = await this.findOne(id);
    await this.placesService.assertOwner(item.placeId, userId);
    return this.prisma.checklistItem.update({ where: { id }, data: dto });
  }

  async remove(id: string, userId: string): Promise<void> {
    const item = await this.findOne(id);
    await this.placesService.assertOwner(item.placeId, userId);
    await this.prisma.checklistItem.delete({ where: { id } });
  }
}
