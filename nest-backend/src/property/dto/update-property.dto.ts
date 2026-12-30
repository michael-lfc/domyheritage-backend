import { PartialType } from '@nestjs/swagger';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { CreatePropertyDto } from './create-property.dto';

/**
 * Partial property edit payload. Property approval status is intentionally
 * excluded: editing details must never approve a listing.
 * If `images` is supplied, it replaces the current image list; if omitted,
 * existing images are left untouched.
 */
export class UpdatePropertyDto extends PartialType(CreatePropertyDto) {
  @ApiPropertyOptional({
    type: [String],
    example: ['https://res.cloudinary.com/example/image/upload/property-1.jpg'],
    description: 'Optional replacement image list. Omit to keep existing images; send [] to remove all images.',
  })
  images?: string[];
}
