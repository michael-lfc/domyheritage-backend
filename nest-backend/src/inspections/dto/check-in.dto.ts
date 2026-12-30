import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, Max, Min } from 'class-validator';

/** Body for POST /inspections/:id/check-in (assigned inspector) */
export class CheckInDto {
  @ApiProperty({
    example: 6.4474,
    minimum: -90,
    maximum: 90,
    description: "The inspector's current latitude (from the phone's GPS).",
  })
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;

  @ApiProperty({
    example: 3.4736,
    minimum: -180,
    maximum: 180,
    description: "The inspector's current longitude.",
  })
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;
}