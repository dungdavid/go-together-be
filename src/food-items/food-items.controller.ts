import { Body, Controller, Delete, HttpCode, HttpStatus, Param, Patch, UseGuards } from '@nestjs/common';
import { FoodItem } from '@prisma/client';
import { FoodItemsService } from './food-items.service';
import { UpdateFoodItemDto } from './dto/update-food-item.dto';
import { JwtAuthGuard, JwtPayload } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('food-items')
export class FoodItemsController {
  constructor(private readonly foodItemsService: FoodItemsService) {}

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  update(
    @Param('id') id: string,
    @Body() dto: UpdateFoodItemDto,
    @CurrentUser() currentUser: JwtPayload,
  ): Promise<FoodItem> {
    return this.foodItemsService.update(id, dto, currentUser.sub);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id') id: string, @CurrentUser() currentUser: JwtPayload): Promise<void> {
    return this.foodItemsService.remove(id, currentUser.sub);
  }
}
