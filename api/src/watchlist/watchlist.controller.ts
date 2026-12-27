import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { AddWatchlistDto } from './dto/add-watchlist.dto';
import { WatchlistItem, WatchlistService } from './watchlist.service';

@Controller('watchlist')
export class WatchlistController {
  constructor(private readonly watchlistService: WatchlistService) {}

  @Get()
  list(): Promise<WatchlistItem[]> {
    return this.watchlistService.list();
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  add(@Body() dto: AddWatchlistDto): Promise<WatchlistItem> {
    return this.watchlistService.add(dto.symbol);
  }

  @Delete(':symbol')
  remove(
    @Param('symbol') symbol: string,
  ): Promise<{ symbol: string; removed: true }> {
    return this.watchlistService.remove(symbol);
  }
}
