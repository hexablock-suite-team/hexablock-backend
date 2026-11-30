Testing Architecture & Agent Directives — HexaBlock Suite (Clean Architecture & DDD)
Este documento contiene la especificación normativa y las directrices obligatorias de generación de pruebas para el backend (NestJS/TypeScript) basadas en Clean Architecture, Domain-Driven Design (DDD) y los 4 pilares de pruebas unitarias de Vladimir Khorikov.

AUDIENCIA Y PROPÓSITO: Este archivo está estructurado como una guía de directivas inequívocas para agentes de Inteligencia Artificial (LLMs/Code Assistants) y desarrolladores. Todo código de prueba generado DEBE adherirse estrictamente a estas restricciones.

1. Directivas Críticas para el Agente (System Prompt Rules)
1.1 Restricciones Negativas Estrictas (Lo que el Agente NUNCA debe hacer)
PROHIBIDO el acoplamiento estructural en los tests (*.spec.ts): Nunca pruebes detalles internos, algoritmos privados, métodos privados ni getters/setters triviales. La prueba debe evaluar QUÉ hace el sistema (comportamiento observable), nunca CÓMO está implementado internamente.
PROHIBIDO configurar dobles de prueba dentro de *.spec.ts: Ningún archivo de test debe contener llamadas directas como .mockResolvedValue(), jest.spyOn(), mock<T>() o instanciaciones complejas de servicios. Toda configuración técnica pertenece exclusivamente a la Testing API.
PROHIBIDO crear Object Mothers para entidades secundarias internas: Un Object Mother se asocia ÚNICAMENTE a un Agregado Raíz (Aggregate Root) o a un Value Object que viaja entre agregados. NUNCA crees un Object Mother para una entidad interna suelta; las entidades internas se crean a través de su Agregado Raíz para preservar las invariantes de dominio.
PROHIBIDO el uso de mocks en src/domain/: La capa de dominio se prueba de forma 100% pura y determinista. Cero dobles de interacción (jest.fn()).
PROHIBIDO el Mock Chaining y Mock Overuse en aplicación: Prohibido encadenar mocks de llamadas internas. Los mocks o fakes se limitan a las fronteras del sistema (repositorios, reloj, servicios externos).
PROHIBIDO el no-determinismo: Prohibido el uso de Date.now(), new Date() sin argumentos o Math.random() dentro del dominio o aplicación. La hora se inyecta mediante el puerto IClock (FixedClock en pruebas).
1.2 Reglas de Formato y Nomenclatura Obligatorias
Formato de nombres de tests: Siempre usar should_<expected_result>_when_<condition> en inglés snake_case.
Estructura AAA explícita: Toda prueba debe incluir comentarios explícitos separando las fases:
// Given
...
// When
...
// Then
...
2. La Arquitectura de la Prueba: Modelo de 3 Capas
Para garantizar que un cambio en la estructura del código de producción no rompa los tests, las pruebas deben dividirse estrictamente en tres capas de responsabilidad única (SRP aplicado al Testing):

[Nivel 1: Test Limpio (*.spec.ts)]
       │
       │ invoca solo métodos semánticos (given / when / then)
       ▼
[Nivel 2: Testing API / Test Builder (*TestAPI.ts)]
       │
       ├─► Instancia y orquesta el SUT (Subject Under Test)
       ├─► Encapsula Mocks, Spies y Fakes (la "suciedad técnica")
       │
       │ solicita entidades y agregados válidos
       ▼
[Nivel 3: Object Mother (*Mother.ts)]
       │
       └─► Construye Agregados Raíz o Value Objects en estados válidos
Capa 1: El Test Limpio (Nivel Superior — Especificación Viva)
Archivo: test/{domain|application|adapters|integration}/**/*.spec.ts
Rol: Actúa como documentación viva e historia de usuario.
Regla de Diseño: Habla exclusivamente el lenguaje ubicuo de negocio. No conoce frameworks de mocking ni la firma del constructor del SUT. Si el SUT cambia sus dependencias, este archivo no sufre modificaciones.
Capa 2: Testing API / Test Builder (Nivel Medio — El Director de Escena)
Archivo: test/_support/builders/*TestAPI.ts o *Harness.ts
Rol: Capa de abstracción y puente entre el lenguaje de negocio del test y los detalles técnicos del runtime.
Regla de Diseño:
Instancia el SUT y sus colaboradores (fakes o mocks).
Expone una API fluida (given...(), when...(), then...()).
Atrapa excepciones en las acciones when para permitir verificaciones en then.
Centraliza cualquier cambio técnico de firmas, puertos o inyecciones en un solo punto.
Capa 3: Object Mother (Nivel Inferior — El Director de Casting)
Archivo: test/_support/mothers/*Mother.ts
Rol: Fábrica estática que centraliza la creación de datos de prueba válidos.
Regla de Diseño:
Métodos estáticos descriptivos con nombres de estados de dominio (ej. UserMother.vip(), UserMother.regular(), ProgressMother.completedLevel()).
Acepta opcionalmente Partial<T> para sobrescribir atributos puntuales necesarios en un escenario específico.
Regla Mandatoria DDD: Se crea única y exclusivamente para Agregados Raíz o Value Objects. Jamás para entidades hijas dependientes.
3. Matriz de Componentes y Ubicación de Archivos
test/
├── _support/
│   ├── mothers/       # [Nivel 3] Fábricas estáticas de Agregados y VOs (ej. UserMother.ts, ProgressMother.ts)
│   ├── builders/      # [Nivel 2] Testing APIs y DSLs fluidos (ej. DiscountTestAPI.ts, ProgressSyncTestAPI.ts)
│   ├── harnesses/     # [Nivel 2] Orquestadores para pruebas complejas de integración y AOP
│   ├── fakes/         # Implementaciones in-memory de puertos (InMemoryUserRepository, FixedClock)
│   └── fixtures/      # Contratos JSON y fixtures estáticos cliente-backend
├── domain/            # [Nivel 1] Pruebas de reglas puras de dominio (monotonía, VOs, invariantes)
├── application/       # [Nivel 1] Pruebas de casos de uso y decoradores AOP mediante Testing APIs
├── adapters/          # [Nivel 1] Pruebas de mappers, DTOs y filtros de excepción HTTP
├── integration/       # [Nivel 1] Pruebas E2E de endpoints HTTP con Supertest y SQLite :memory:
└── contracts/         # [Nivel 1] Validación de esquemas OpenAPI contra cliente Flutter
4. Ejemplos Normativos (Few-Shot Contract for Agents)
4.1 Ejemplo de lo que NO se debe generar (ANTI-PATRÓN RECHAZADO)
// INCORRECTO: Acoplamiento estructural, suciedad técnica en el test y mock chaining
describe('DiscountService', () => {
  it('test discount', async () => {
    const userRepoMock = { findById: jest.fn() };
    const user = new User('1', UserType.VIP, 'a@b.com'); // Instanciación manual dispersa
    userRepoMock.findById.mockResolvedValue(user);       // Mocks configurados dentro del test
    const service = new DiscountService(userRepoMock);    // Acoplamiento al constructor del SUT

    const result = await service.calculateDiscount('1', 100);

    expect(userRepoMock.findById).toHaveBeenCalledWith('1'); // Verificación de interacción frágil
    expect(result).toBe(10);
  });
});
4.2 Ejemplo Canónico del Patrón de 3 Capas (PATRÓN OBLIGATORIO)
Paso 1: Object Mother (Capa 3)
// test/_support/mothers/UserMother.ts
import { User, UserType } from 'src/domain/user/user.entity';

export class UserMother {
  public static vip(overrides: Partial<User> = {}): User {
    return new User({
      id: 'usr-vip-001',
      type: UserType.VIP,
      email: 'vip@hexablock.com',
      ...overrides,
    });
  }

  public static regular(overrides: Partial<User> = {}): User {
    return new User({
      id: 'usr-reg-002',
      type: UserType.REGULAR,
      email: 'regular@hexablock.com',
      ...overrides,
    });
  }
}
Paso 2: Testing API (Capa 2)
// test/_support/builders/DiscountTestAPI.ts
import { mock, MockProxy } from 'jest-mock-extended';
import { DiscountService } from 'src/application/discount/discount.service';
import { IUserRepository } from 'src/application/ports/user-repository.interface';
import { UserMother } from '../mothers/UserMother';
import { User, UserType } from 'src/domain/user/user.entity';

export class DiscountTestAPI {
  private userRepoMock: MockProxy<IUserRepository>;
  private service: DiscountService;
  private currentUser: User | null = null;
  private result: number | null = null;
  private caughtError: Error | null = null;

  constructor() {
    this.userRepoMock = mock<IUserRepository>();
    this.service = new DiscountService(this.userRepoMock);
  }

  // --- GIVEN ---
  public givenUser(type: UserType): this {
    this.currentUser = type === UserType.VIP ? UserMother.vip() : UserMother.regular();
    this.userRepoMock.findById.calledWith(this.currentUser.id).mockResolvedValue(this.currentUser);
    return this;
  }

  public givenUserDoesNotExist(id: string): this {
    this.currentUser = null;
    this.userRepoMock.findById.calledWith(id).mockResolvedValue(null);
    return this;
  }

  // --- WHEN ---
  public async whenCalculatingDiscount(cartTotal: number): Promise<this> {
    const userId = this.currentUser ? this.currentUser.id : 'non-existent';
    try {
      this.result = await this.service.calculateDiscount(userId, cartTotal);
    } catch (err) {
      this.caughtError = err as Error;
    }
    return this;
  }

  // --- THEN ---
  public thenDiscountShouldBe(expected: number): void {
    expect(this.caughtError).toBeNull();
    expect(this.result).toBe(expected);
  }

  public thenItShouldFailWith(message: string): void {
    expect(this.caughtError).toBeDefined();
    expect(this.caughtError?.message).toBe(message);
  }
}
Paso 3: Test Limpio (Capa 1)
// test/application/discount.spec.ts
import { DiscountTestAPI } from 'test/_support/builders/DiscountTestAPI';
import { UserType } from 'src/domain/user/user.entity';

describe('Discount Calculation (Living Specification)', () => {
  it('should_apply_ten_percent_discount_when_user_is_vip', async () => {
    // Given
    const api = new DiscountTestAPI().givenUser(UserType.VIP);

    // When
    await api.whenCalculatingDiscount(100);

    // Then
    api.thenDiscountShouldBe(10);
  });

  it('should_not_apply_discount_when_user_is_regular', async () => {
    // Given
    const api = new DiscountTestAPI().givenUser(UserType.REGULAR);

    // When
    await api.whenCalculatingDiscount(100);

    // Then
    api.thenDiscountShouldBe(0);
  });

  it('should_fail_when_user_does_not_exist', async () => {
    // Given
    const api = new DiscountTestAPI().givenUserDoesNotExist('missing-id');

    // When
    await api.whenCalculatingDiscount(100);

    // Then
    api.thenItShouldFailWith('User not found');
  });
});
5. Reglas de Negocio e Invariantes del Dominio HexaBlock
Cuando se generen pruebas para el dominio o casos de uso del juego HexaBlock, se deben aplicar las siguientes invariantes requeridas:

Fusión Monotónica de Progreso (BR-G3, UC-016):
En juegos de puntuación (hexa_lines, hexa_merge), bestScore nunca disminuye frente a un puntaje entrante menor.
En hexa_fit, para cada registro de nivel (LevelRecord), se conservan independientemente las mejores métricas históricas: stars más alta, bestScore más alto, fewestMoves menor y shortestTimeMs menor.
Autoridad y Determinismo del Leaderboard (BR-G4, RF-012, UC-017):
El ranking se calcula únicamente a partir de datos sincronizados válidos.
Criterio de desempate determinista probado cuando dos jugadores obtienen el mismo puntaje.
Aislamiento por Usuario y GameId (BR-G5, RF-011–RF-013):
Un usuario no puede alterar ni sobrescribir el progreso de otro.
Cualquier gameId no reconocido o ausente debe arrojar un error de validación (400/422).
Validación de Integridad de Niveles (RF-013, UC-019):
En hexa_fit, la sumatoria total de celdas de las piezas suministradas debe coincidir exactamente con el área de celdas de la figura objetivo del nivel.
Seguridad y Autorización (RF-010, RNF-09, RNF-10):
Contraseñas siempre hasheadas. Rechazo con 401 ante credenciales inválidas o tokens JWT expirados/manipulados. Endpoints de gestión de niveles protegidos por rol administrativo (403).
6. Lista de Verificación para el Agente (Validation Checklist)
Antes de finalizar la generación de cualquier prueba, el agente debe auto-evaluar:

[ ] ¿El archivo *.spec.ts está completamente libre de llamadas a librerías de mocks (jest.fn(), .mockResolvedValue())?
[ ] ¿La prueba se lee como una especificación de comportamiento en lenguaje de negocio?
[ ] ¿Se han separado las fases explícitamente con // Given, // When, // Then?
[ ] ¿El nombre de la prueba cumple estrictamente should_<expected_result>_when_<condition>?
[ ] ¿Los objetos de dominio se obtienen a través de un Object Mother y este representa un Aggregate Root o Value Object válido?
[ ] ¿Toda la interacción con el SUT está mediada por la Testing API o Harness correspondiente?