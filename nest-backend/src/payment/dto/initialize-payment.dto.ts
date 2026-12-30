// import {
//   IsString,
//   IsNumber,
//   IsOptional,
//   IsEnum,
//   IsUrl,
//   IsUUID,
//   Min,
// } from 'class-validator';
// import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
// import { Type } from 'class-transformer';

// export enum PaymentTypeDto {
//   property_purchase = 'property_purchase',
//   subscription = 'subscription',
//   booking_payment = 'booking_payment',
//   rent_payment = 'rent_payment',
//   investment = 'investment',
// }

// export class InitializePaymentDto {
//   @ApiPropertyOptional({ example: 130000000, description: 'Required for non-rent payments. For rent_payment, the backend uses the approved application price.' })
//   @IsOptional()
//   @Type(() => Number)
//   @IsNumber()
//   @Min(1)
//   amount?: number;

//   @ApiProperty({ enum: PaymentTypeDto, example: 'property_purchase' })
//   @IsEnum(PaymentTypeDto)
//   type!: PaymentTypeDto;

//   @ApiPropertyOptional({ example: 'uuid-rental-application-id' })
//   @IsOptional()
//   @IsUUID()
//   rental_application_id?: string;

//   @ApiPropertyOptional({ example: 'uuid-property-id' })
//   @IsOptional()
//   @IsString()
//   property_id?: string;

//   @ApiPropertyOptional({ example: 'NGN' })
//   @IsOptional()
//   @IsString()
//   currency?: string;

//   @ApiPropertyOptional({ example: 'https://domyheritage.com/payment/callback' })
//   @IsOptional()
//   @IsUrl()
//   callback_url?: string;
// }

import {
  IsString,
  IsNumber,
  IsOptional,
  IsEnum,
  IsUrl,
  IsUUID,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export enum PaymentTypeDto {
  property_purchase = 'property_purchase',
  subscription = 'subscription',
  booking_payment = 'booking_payment',
  rent_payment = 'rent_payment',
  investment = 'investment',
}

export class InitializePaymentDto {
  @ApiPropertyOptional({ example: 130000000, description: 'Required for non-rent, non-booking payments. For rent_payment and booking_payment the backend uses the stored price.' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  amount?: number;

  @ApiProperty({ enum: PaymentTypeDto, example: 'property_purchase' })
  @IsEnum(PaymentTypeDto)
  type!: PaymentTypeDto;

  @ApiPropertyOptional({ example: 'uuid-rental-application-id' })
  @IsOptional()
  @IsUUID()
  rental_application_id?: string;

  @ApiPropertyOptional({ example: 'uuid-booking-id', description: 'Required for booking_payment. The backend charges the booking total and ignores any other amount.' })
  @IsOptional()
  @IsUUID()
  booking_id?: string;

  @ApiPropertyOptional({ example: 'uuid-property-id' })
  @IsOptional()
  @IsString()
  property_id?: string;

  @ApiPropertyOptional({ example: 'NGN' })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiPropertyOptional({ example: 'https://domyheritage.com/payment/callback' })
  @IsOptional()
  @IsUrl()
  callback_url?: string;
}