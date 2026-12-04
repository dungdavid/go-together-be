import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { Photo } from '@prisma/client';
import { PhotosService } from './photos.service';
import { CreatePhotoDto } from './dto/create-photo.dto';
import { JwtAuthGuard, OptionalJwtAuthGuard, JwtPayload } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('places/:placeId/photos')
export class PlacesPhotosController {
  constructor(private readonly photosService: PhotosService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  create(
    @Param('placeId') placeId: string,
    @Body() dto: CreatePhotoDto,
    @CurrentUser() currentUser: JwtPayload,
  ): Promise<Photo> {
    return this.photosService.create(placeId, dto, currentUser.sub);
  }

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  findAll(@Param('placeId') placeId: string, @CurrentUser() currentUser?: JwtPayload): Promise<Photo[]> {
    return this.photosService.findAllForPlace(placeId, currentUser?.sub);
  }
}
