import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { PlacesService } from './places.service';
import { CreatePlaceDto } from './dto/create-place.dto';
import { UpdatePlaceDto } from './dto/update-place.dto';
import { ListPlacesQueryDto } from './dto/list-places-query.dto';
import { PlaceWithRelations } from './place-with-relations';
import { PaginatedResult } from '../common/paginated-result';
import { PlaceStats } from './place-stats';
import { JwtAuthGuard, OptionalJwtAuthGuard, JwtPayload } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('places')
export class PlacesController {
  constructor(private readonly placesService: PlacesService) {}

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  findAll(
    @Query() query: ListPlacesQueryDto,
    @CurrentUser() currentUser?: JwtPayload,
  ): Promise<PaginatedResult<PlaceWithRelations>> {
    return this.placesService.findAllForUser(currentUser?.sub, query);
  }

  @Get('stats')
  @UseGuards(JwtAuthGuard)
  getStats(@CurrentUser() currentUser: JwtPayload): Promise<PlaceStats> {
    return this.placesService.getStats(currentUser.sub);
  }

  @Get(':id')
  @UseGuards(OptionalJwtAuthGuard)
  findOne(@Param('id') id: string, @CurrentUser() currentUser?: JwtPayload): Promise<PlaceWithRelations> {
    return this.placesService.findOneForViewer(id, currentUser?.sub);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@Body() dto: CreatePlaceDto, @CurrentUser() currentUser: JwtPayload): Promise<PlaceWithRelations> {
    return this.placesService.create(dto, currentUser.sub);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  update(
    @Param('id') id: string,
    @Body() dto: UpdatePlaceDto,
    @CurrentUser() currentUser: JwtPayload,
  ): Promise<PlaceWithRelations> {
    return this.placesService.update(id, dto, currentUser.sub);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id') id: string, @CurrentUser() currentUser: JwtPayload): Promise<void> {
    return this.placesService.remove(id, currentUser.sub);
  }
}
