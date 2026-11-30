import { HealthController } from '../../src/adapters';
import { FixedClock } from '../_support/fakes/FixedClock';

describe('HealthController', () => {
  it('should_return_ok_status_and_supported_variants_when_health_is_checked', () => {
    // Given
    const clock = new FixedClock(['2026-11-29T12:00:00.000Z']);
    const controller = new HealthController(clock);

    // When
    const response = controller.getHealth();

    // Then
    expect(response).toEqual({
      status: 'ok',
      service: 'hexablock-backend',
      supportedVariants: ['hexa_lines', 'hexa_fit', 'hexa_merge'],
      timestamp: '2026-11-29T12:00:00.000Z',
    });
  });
});
