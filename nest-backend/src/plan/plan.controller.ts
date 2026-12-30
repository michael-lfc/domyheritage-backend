import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiResponse,
} from '@nestjs/swagger';

import { PlanService } from './plan.service';
import { CreatePlanDto } from './dto/create-plan.dto';
import { UpdatePlanDto } from './dto/update-plan.dto';

import {
  PlanResponseDto,
  PlanMutationResponseDto,
  DeletePlanResponseDto,
} from './dto/plan-response.dto';

import { JwtGuard } from '../common/guards/jwt.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';

@ApiTags('Plan')
@Controller('plan')
export class PlanController {
  constructor(private readonly planService: PlanService) {}

  @Get('admin/all')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get all subscription plans, including deactivated plans — Admin only' })
  @ApiResponse({
    status: 200,
    description: 'List of active and deactivated subscription plans',
    type: PlanResponseDto,
    isArray: true,
  })
  getAllPlansForAdmin() {
    return this.planService.getAllPlans(true);
  }

  @Get()
  @ApiOperation({
    summary: 'Get all subscription plans',
  })
  @ApiResponse({
    status: 200,
    description: 'List of all subscription plans',
    type: PlanResponseDto,
    isArray: true,
  })
  getAllPlans() {
    return this.planService.getAllPlans();
  }

  @Post('new-plan')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Create a new plan — Admin only',
  })
  @ApiResponse({
    status: 201,
    description: 'Plan created successfully',
    type: PlanMutationResponseDto,
  })
  createPlan(@Body() dto: CreatePlanDto) {
    return this.planService.createPlan(dto);
  }

  @Patch(':id')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Update a plan — Admin only',
  })
  @ApiParam({
    name: 'id',
    description: 'Plan ID (UUID)',
    example: '3f2b8c1e-9a4d-4e7b-8c55-2d1f6a7b9e10',
  })
  @ApiResponse({
    status: 200,
    description: 'Plan updated successfully',
    type: PlanMutationResponseDto,
  })
  updatePlan(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePlanDto,
  ) {
    return this.planService.updatePlan(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Delete a plan — Admin only',
  })
  @ApiParam({
    name: 'id',
    description: 'Plan ID (UUID)',
    example: '3f2b8c1e-9a4d-4e7b-8c55-2d1f6a7b9e10',
  })
  @ApiResponse({
    status: 200,
    description: 'Plan deleted successfully',
    type: DeletePlanResponseDto,
  })
  deletePlan(@Param('id', ParseUUIDPipe) id: string) {
    return this.planService.deletePlan(id);
  }
}
