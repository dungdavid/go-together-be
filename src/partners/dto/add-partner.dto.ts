import { IsNotEmpty, IsString } from 'class-validator';

export class AddPartnerDto {
  @IsString()
  @IsNotEmpty()
  partnerId!: string;
}
