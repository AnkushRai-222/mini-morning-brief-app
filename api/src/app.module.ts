import { Module } from '@nestjs/common';
import { BriefController } from './brief/brief.controller';
import { BriefService } from './brief/brief.service';
import { DatabaseModule } from './db/database.module';
import { HealthController } from './health/health.controller';
import { InstrumentsController } from './instruments/instruments.controller';
import { InstrumentsService } from './instruments/instruments.service';
import { WatchlistController } from './watchlist/watchlist.controller';
import { WatchlistService } from './watchlist/watchlist.service';

@Module({
  imports: [DatabaseModule],
  controllers: [
    HealthController,
    InstrumentsController,
    WatchlistController,
    BriefController,
  ],
  providers: [InstrumentsService, WatchlistService, BriefService],
})
export class AppModule {}
