import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
import { PartnersService } from './partners.service';
import { AddPartnerDto } from './dto/add-partner.dto';
import { PartnerSummary } from './partner-summary';
import { JwtAuthGuard, JwtPayload } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('users/me/partners')
@UseGuards(JwtAuthGuard)
export class PartnersController {
  constructor(private readonly partnersService: PartnersService) {}

  @Get()
  findAll(@CurrentUser() currentUser: JwtPayload): Promise<PartnerSummary[]> {
    return this.partnersService.findAll(currentUser.sub);
  }

  @Post()
  add(@Body() dto: AddPartnerDto, @CurrentUser() currentUser: JwtPayload): Promise<PartnerSummary> {
    return this.partnersService.add(currentUser.sub, dto.partnerId);
  }

  @Delete(':partnerId')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('partnerId') partnerId: string, @CurrentUser() currentUser: JwtPayload): Promise<void> {
    return this.partnersService.remove(currentUser.sub, partnerId);
  }
}
