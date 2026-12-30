// import { ApiProperty } from '@nestjs/swagger';

// export class MessageResponseDto {
//   @ApiProperty({
//     example: 'Password changed successfully',
//   })
//   message!: string;
// }


import { ApiProperty } from '@nestjs/swagger';
export class UserMessageResponseDto {
    @ApiProperty({
    example: 'Password changed successfully',
  })
  message!: string;
}