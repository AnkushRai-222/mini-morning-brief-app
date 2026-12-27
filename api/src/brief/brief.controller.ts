import { Controller, Get, Query } from '@nestjs/common';
import { BriefService } from './brief.service';
import { BriefResponse } from './brief.types';

@Controller('brief')
export class BriefController {
  constructor(private readonly briefService: BriefService) {}

  @Get()
  getBrief(@Query('date') date?: string): Promise<BriefResponse> {
    const trimmed = date?.trim();
    return this.briefService.getBrief(trimmed === '' ? undefined : trimmed);
  }
}
