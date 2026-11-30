# Testing Architecture — HexaBlock Suite (Backend NestJS/TypeScript)

> Documento **obligatorio**. Toda prueba de este repositorio DEBE seguir esta metodología.
> Decisión arquitectónica registrada en [ADR-0004](adr/0004-testing-strategy.md).
> Basado en los 4 pilares de Khorikov (*Unit Testing*, caps. 2–4), *The Test Boundary*
> (R. C. Martin) y los requisitos de prueba del proyecto (`RNF-04`–`RNF-07`, `RNF-09`–`RNF-10`, `RNF-12`).

---

## 0. Reglas no negociables

1. **Enfoque en comportamiento (Classical School):** prueba comportamientos observables, contratos públicos, reglas de negocio (`BR-G1`–`BR-G5`) y casos borde requeridos; no escribas pruebas triviales para getters/setters de una línea ni acoples tests a detalles privados.
2. **Patrón AAA** en cada test, expresado explícitamente con comentarios **`// Given` / `// When` / `// Then`**.
3. **Convención de nombres:** `should_<expected_result>_when_<condition>` (en inglés), ej. `should_keep_higher_score_when_incoming_progress_has_lower_score`.
4. **State over interaction:** verifica estado o resultado devuelto, NO llamadas internas. Usa mocks/spies de Jest (`jest.fn()`) **solo** cuando la interacción ES el comportamiento observable (ej. decoradores AOP de logging/métricas/caché o fronteras externas no gestionadas). **Cero mocks en `test/domain/`.**
5. **Determinismo:** el tiempo se inyecta mediante el puerto `IClock` (`FixedClock` en tests). Prohibido usar `Math.random()`, `Date.now()` o `new Date()` sin argumentos dentro de `src/domain/`.
6. **Resistencia al refactor:** un test no debe romperse al reestructurar la implementación interna.
7. **Pruebas rápidas e independientes:** `domain/` y `application/` se prueban con repositorios fake in-memory en milisegundos; `integration/` prueba los endpoints HTTP con `supertest` y persistencia en memoria (fakes in-memory o SQLite `:memory:`).

---

## 1. Los 4 pilares de un buen unit test (Khorikov)

Cada prueba debe balancear:
- **Protección ante regresiones**
- **Resistencia al refactor**
- **Feedback rápido** (milisegundos en TypeScript puro para `domain/`, `application/` y `adapters/`)
- **Mantenibilidad** (ceremonia proporcional a la complejidad de la capa)

---

## 2. Arquitectura híbrida por capas

| Capa / Categoría | Runner | Estilo y colaboradores | Dobles y helpers permitidos |
|---|---|---|---|
| `src/domain/` — Entidades, VOs (`GameId`, `Progress`, `LevelRecord`, `LevelDefinition`, `Coord`), fusión monotónica (`BR-G3`), ranking (`BR-G4`) y validadores de nivel | `jest` | Unit tests directos AAA sobre lógica de dominio pura. | Constructores directos para VOs simples (`GameId.of('hexa_lines')`, `LevelRecord`). **Fluent Builders** (`ProgressBuilder`, `LevelDefinitionBuilder`) para estructuras complejas. **Cero `jest.fn()` / mocks.** |
| `src/application/` — Casos de uso genéricos y decoradores AOP | `jest` | **Sociables** con `src/domain/` real + **repositorios fake in-memory** (`InMemoryUserRepository`, `InMemoryProgressRepository`, `InMemoryLevelRepository`, `FakePasswordHasher`, `FakeTokenService`, `FixedClock`). | **Test Harness** ligero cuando el cableado multi-puerto se repite. `jest.fn()` únicamente para verificar interacciones en decoradores AOP (`ILogger`, `IMetricsCollector`). |
| `src/adapters/` — Controllers, Mappers y DTOs | `jest` | Pruebas de round-trip de mappers (`Entity ↔ DTO ↔ PersistenceRecord`) y traducción de errores de dominio a códigos HTTP (`RF-015`). | Builders y fixtures tipados. |
| `integration/` — Endpoints REST (`RF-010`–`RF-015`) y carga de niveles JSON | `jest` + `supertest` | Flujos HTTP extremo a extremo (Registro/Login JWT, Sync Progress por `gameId`, Leaderboard global y por nivel, GET/PUT de niveles y validación de los ≥ 15 niveles JSON de Hexa Fit) con persistencia en memoria. | App NestJS de prueba con SQLite `:memory:` o repositorios in-memory + helper HTTP fluido. |
| `contracts/` — Contrato cliente–backend (`RNF-07`) | `jest` | Pruebas contra **fixtures de contrato JSON/OpenAPI** compartidos con el cliente Flutter que verifican esquemas de request/response, dimensión obligatoria `gameId` y estructura uniforme de errores HTTP (`RF-014`, `RF-015`). | Fixtures JSON en `test/_support/fixtures/contracts/` + validadores de esquema OpenAPI/DTO. |

---

## 3. Ubicación de archivos

```text
test/
  _support/
    builders/        # ProgressBuilder, LevelDefinitionBuilder, UserBuilder
    harnesses/       # ProgressSyncHarness, AuthTestHarness, ApiTestHarness
    fakes/           # InMemoryUserRepository, InMemoryProgressRepository, InMemoryLevelRepository, FixedClock
    fixtures/        # Fixtures JSON de contratos cliente-backend y los >=15 niveles de Hexa Fit
  domain/            # Espeja src/domain: VOs, fusión monotónica, desempates de leaderboard, validación de niveles
  application/       # Casos de uso genéricos y decoradores AOP
  adapters/          # Round-trips de mappers/DTOs y filtros de excepción HTTP
  integration/       # Endpoints HTTP con Supertest (JWT, progress, leaderboard, levels por gameId)
  contracts/         # Validación de contratos JSON/OpenAPI cliente-backend
```

---

## 4. Plantillas concretas de HexaBlock Backend

### 4.1 Dominio — Regla de monotonía de progreso (`BR-G3`)

```typescript
describe('Progress.merge', () => {
  it('should_keep_existing_best_score_and_stars_when_incoming_progress_is_lower', () => {
    // Given
    const current = ProgressBuilder.forGame('hexa_fit')
      .withLevelRecord({ levelId: 'level-01', stars: 3, bestScore: 1200, fewestMoves: 8, shortestTimeMs: 15000 })
      .build();
    const incoming = ProgressBuilder.forGame('hexa_fit')
      .withLevelRecord({ levelId: 'level-01', stars: 1, bestScore: 600, fewestMoves: 14, shortestTimeMs: 28000 })
      .build();

    // When
    const merged = current.merge(incoming);

    // Then
    const record = merged.getLevelRecord('level-01');
    expect(record?.stars).toBe(3);
    expect(record?.bestScore).toBe(1200);
    expect(record?.fewestMoves).toBe(8);
    expect(record?.shortestTimeMs).toBe(15000);
  });
});
```

### 4.2 Aplicación — Sociable con Fakes in-memory + Harness

```typescript
describe('SyncProgressUseCase', () => {
  it('should_merge_and_persist_monotonic_progress_when_valid_game_id_is_synced', async () => {
    // Given
    const harness = new ProgressSyncHarness();
    await harness.givenExistingProgress('user-1', 'hexa_lines', { bestScore: 1500 });

    // When
    const result = await harness.syncProgress.execute({
      userId: 'user-1',
      gameId: 'hexa_lines',
      bestScore: 900,
    });

    // Then
    expect(result.bestScore).toBe(1500);
    const stored = await harness.progressRepo.findByUserAndGame('user-1', 'hexa_lines');
    expect(stored?.bestScore).toBe(1500);
  });
});
```

### 4.3 Aplicación — Decorador AOP (interacción observable con `ILogger`)

```typescript
describe('LoggingUseCaseDecorator', () => {
  it('should_record_entry_exit_and_duration_when_wrapped_use_case_succeeds', async () => {
    // Given
    const logger = { info: jest.fn(), error: jest.fn() };
    const clock = new FixedClock([1000, 1045]);
    const innerUseCase: IUseCase<{ gameId: string }, string> = {
      execute: async (input) => `ok:${input.gameId}`,
    };
    const decorated = new LoggingUseCaseDecorator('SyncProgress', innerUseCase, logger, clock);

    // When
    const output = await decorated.execute({ gameId: 'hexa_merge' });

    // Then
    expect(output).toBe('ok:hexa_merge');
    expect(logger.info).toHaveBeenCalledWith(
      expect.stringContaining('SyncProgress'),
      expect.objectContaining({ durationMs: 45 }),
    );
  });
});
```

---

## 5. Casos borde e invariantes obligatorios

- **Monotonicidad del progreso (`BR-G3`, `UC-016`):** `bestScore` nunca baja; en `hexa_fit`, `stars`, `bestScore`, `fewestMoves` y `shortestTimeMs` conservan siempre la mejor marca histórica independientemente del orden de llegada.
- **Autoridad del leaderboard (`BR-G4`, `RF-012`, `UC-017`):** el ranking se calcula únicamente a partir del progreso sincronizado; criterio de desempate determinista documentado y probado cuando dos jugadores empatan en puntaje.
- **Aislamiento por cuenta y dimensión `gameId` (`BR-G5`, `RF-011`–`RF-013`):** un usuario nunca sobrescribe el progreso de otro; `gameId` inválido o ausente produce error HTTP consistente (`400`/`422`).
- **Validación de niveles (`RF-013`, `UC-019`):** esquema genérico con sección por `gameId`; en `hexa_fit`, suma de celdas de las piezas == cantidad de celdas de la figura objetivo; rechazo de niveles con huecos o áreas inconsistentes.
- **Seguridad (`RF-010`, `RNF-09`, `RNF-10`, `UC-012`, `UC-013`, `UC-019`):** contraseñas almacenadas únicamente con hash, rechazo de credenciales inválidas (`401`), tokens JWT expirados o manipulados rechazados (`401`), endpoints administrativos de publicación de niveles protegidos por rol (`403`).

---

## 6. CI y política de cobertura

- **En cada PR (GitHub Actions):**
  1. Ejecutar `python3 tool/check_architecture.py` para verificar pureza de imports en `src/domain/**`, `src/application/**` y `src/adapters/**` y convención de nombres `should_<expected_result>_when_<condition>`.
  2. Ejecutar linter, chequeo de tipos (`tsc --noEmit`) y todas las suites de Jest (`domain`, `application`, `adapters`, `integration`, `contracts`).
- **Cobertura informativa:** CI reporta la cobertura por capa en `$GITHUB_STEP_SUMMARY` sin umbral numérico duro (`ADR-0004`).

---

## 7. Checklist antes de dar por hecho un test

- [ ] ¿Sigue AAA (`// Given` / `// When` / `// Then`) y se lee claramente en lenguaje del dominio?
- [ ] ¿El nombre sigue `should_<expected_result>_when_<condition>` en inglés?
- [ ] ¿Verifica estado/resultado (y solo usa `jest.fn()` en fronteras no gestionadas o AOP)?
- [ ] ¿Usa builders/harnesses cuando reducen ruido, sin sobre-ingeniería en VOs simples?
- [ ] ¿No depende de `Math.random()` ni `Date.now()` / `new Date()` en `domain/`?
- [ ] ¿Sobreviviría a un refactor interno sin romperse?
