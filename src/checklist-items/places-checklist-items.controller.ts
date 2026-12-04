import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ChecklistItem } from '@prisma/client';
import { ChecklistItemsService } from './checklist-items.service';
import { CreateChecklistItemDto } from './dto/create-checklist-item.dto';
import { JwtAuthGuard, OptionalJwtAuthGuard, JwtPayload } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('places/:placeId/checklist-items')
export class PlacesChecklistItemsController {
  constructor(private readonly checklistItemsService: ChecklistItemsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  create(
    @Param('placeId') placeId: string,
    @Body() dto: CreateChecklistItemDto,
    @CurrentUser() currentUser: JwtPayload,
  ): Promise<ChecklistItem> {
    return this.checklistItemsService.create(placeId, dto, currentUser.sub);
  }

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  findAll(@Param('placeId') placeId: string, @CurrentUser() currentUser?: JwtPayload): Promise<ChecklistItem[]> {
    return this.checklistItemsService.findAllForPlace(placeId, currentUser?.sub);
  }
}
