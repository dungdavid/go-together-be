import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { FoodItem } from '@prisma/client';
import { FoodItemsService } from './food-items.service';
import { CreateFoodItemDto } from './dto/create-food-item.dto';
import { JwtAuthGuard, OptionalJwtAuthGuard, JwtPayload } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('places/:placeId/food-items')
export class PlacesFoodItemsController {
  constructor(private readonly foodItemsService: FoodItemsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  create(
    @Param('placeId') placeId: string,
    @Body() dto: CreateFoodItemDto,
    @CurrentUser() currentUser: JwtPayload,
  ): Promise<FoodItem> {
    return this.foodItemsService.create(placeId, dto, currentUser.sub);
  }

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  findAll(@Param('placeId') placeId: string, @CurrentUser() currentUser?: JwtPayload): Promise<FoodItem[]> {
    return this.foodItemsService.findAllForPlace(placeId, currentUser?.sub);
  }
}
