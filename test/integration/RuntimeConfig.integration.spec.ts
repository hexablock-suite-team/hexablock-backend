import { ConfigService } from '@nestjs/config';
import { resolveCorsOrigin } from '../../src/main';
import { buildTypeOrmOptions } from '../../src/shared/infrastructure/out/persistence/database.module';

describe('RuntimeConfig (DB_SSL & CORS_ORIGIN hardening)', () => {
  describe('buildTypeOrmOptions', () => {
    const databaseUrl = 'postgres://user:pass@localhost:5432/hexablock';

    function configFrom(values: Record<string, string | undefined>): ConfigService {
      return {
        get: <T = unknown>(key: string): T | undefined => values[key] as T | undefined,
      } as ConfigService;
    }

    it('should_include_ssl_options_when_db_ssl_is_true', () => {
      // Given
      const config = configFrom({
        DATABASE_URL: databaseUrl,
        DB_SSL: '  TrUe ',
      });

      // When
      const options = buildTypeOrmOptions(config);

      // Then
      expect(options).toMatchObject({
        type: 'postgres',
        url: databaseUrl,
        ssl: { rejectUnauthorized: false },
      });
    });

    it('should_omit_ssl_options_when_db_ssl_is_unset', () => {
      // Given
      const config = configFrom({
        DATABASE_URL: databaseUrl,
      });

      // When
      const options = buildTypeOrmOptions(config);

      // Then
      expect('ssl' in options).toBe(false);
    });

    it('should_omit_ssl_options_when_db_ssl_is_false', () => {
      // Given
      const config = configFrom({
        DATABASE_URL: databaseUrl,
        DB_SSL: 'false',
      });

      // When
      const options = buildTypeOrmOptions(config);

      // Then
      expect('ssl' in options).toBe(false);
    });
  });

  describe('resolveCorsOrigin', () => {
    it('should_return_true_when_cors_origin_is_unset_empty_or_wildcard', () => {
      // Given
      const inputs: Array<string | undefined> = [undefined, '', '   ', '*', ' * '];

      // When
      const results = inputs.map((input) => resolveCorsOrigin(input));

      // Then
      expect(results).toEqual([true, true, true, true, true]);
    });

    it('should_return_trimmed_origin_array_when_cors_origin_is_comma_separated', () => {
      // Given
      const raw = ' https://app.hexablock.example , https://admin.hexablock.example , ';

      // When
      const result = resolveCorsOrigin(raw);

      // Then
      expect(result).toEqual(['https://app.hexablock.example', 'https://admin.hexablock.example']);
    });

    it('should_return_true_when_cors_origin_has_only_empty_comma_entries', () => {
      // Given
      const raw = ' , , ';

      // When
      const result = resolveCorsOrigin(raw);

      // Then
      expect(result).toBe(true);
    });
  });
});
