import { Controller, Get, Inject } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { GameVariantRegistry } from '../../../core/domain';
import { CLOCK_PORT, IClock } from '../../../ports/out';

export interface HealthStatusResponseDto {
  status: 'ok';
  service: 'hexablock-backend';
  supportedVariants: readonly string[];
  timestamp: string;
}

@ApiTags('health')
@Controller('health')
export class HealthController {
  private readonly variantRegistry = GameVariantRegistry.createDefault();

  constructor(@Inject(CLOCK_PORT) private readonly clock: IClock) {}

  @Get()
  @ApiOperation({ summary: 'Verify backend status and active HexaBlock game variants' })
  @ApiOkResponse({ description: 'Service is healthy and returns supported gameIds.' })
  public getHealth(): HealthStatusResponseDto {
    return {
      status: 'ok',
      service: 'hexablock-backend',
      supportedVariants: this.variantRegistry.supportedGameIds().map((id) => id.value),
      timestamp: this.clock.now().toISOString(),
    };
  }
}
