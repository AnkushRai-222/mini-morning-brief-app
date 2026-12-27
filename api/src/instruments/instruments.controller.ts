import { Controller, Get } from '@nestjs/common';
import {
  InstrumentListItem,
  InstrumentsService,
} from './instruments.service';

@Controller('instruments')
export class InstrumentsController {
  constructor(private readonly instrumentsService: InstrumentsService) {}

  @Get()
  list(): Promise<InstrumentListItem[]> {
    return this.instrumentsService.listInstruments();
  }
}
