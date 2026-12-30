import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsString, Length, Matches, IsOptional } from 'class-validator';

export class VerifyForeignIdentityDto {
  @ApiProperty({ example: 'GB', description: 'ISO 3166-1 alpha-2 country code of the issuing country.' })
  @IsString()
  @Length(2, 3)
  @Matches(/^[A-Za-z]{2,3}$/)
  country_code!: string;

  @ApiProperty({ example: 'passport', description: 'Identity type configured for this country in VOVE_FOREIGN_IDENTITY_ROUTES.' })
  @IsString()
  @Length(2, 50)
  @Matches(/^[A-Za-z0-9_-]+$/)
  identity_type!: string;

  @ApiProperty({ example: '123456789' })
  @IsString()
  @Length(3, 100)
  identity_number!: string;

  @ApiPropertyOptional({ example: '1990-08-01' })
  @IsOptional()
  @IsDateString()
  date_of_birth?: string;
}