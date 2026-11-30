# HexaBlock Suite

A multi-variant hexagonal puzzle game domain built around a single variant-agnostic model supporting endless and level-based play modes across the Flutter client and the NestJS backend API.

## Language

### Progress, Variants & Synchronization (Shared Client–Backend Core)

**GameVariant**:
A registered game definition identified by a canonical `gameId` (`hexa_lines`, `hexa_fit`, `hexa_merge`), specifying whether play is endless or level-based.
_Avoid_: GameMode, GameType, Minigame

**Progress**:
A player's cumulative, monotonic record for a **GameVariant** (`userId` + `gameId`) — best score and per-level **LevelRecord** entries — that never degrades on retry or synchronization (`BR-G3`).
_Avoid_: SaveData, Stats, Profile

**LevelRecord**:
The best recorded outcome for a single level within a level-based **GameVariant** (stars earned 1–3, best score, fewest moves, and shortest elapsed time).
_Avoid_: LevelProgress, LevelScore

**GameResult**:
An immutable summary of a finished **GameSession** (score, outcome status, move count, elapsed time, and optional level identifier) used to update **Progress**.
_Avoid_: MatchResult, Summary, ScoreReport

**LeaderboardEntry**:
A read-only ranking projection derived exclusively from a player's synchronized **Progress** for a given `gameId` (and optional `levelId`), ordered by score and deterministic tie-breaker rules (`BR-G4`, `RF-012`).
_Avoid_: ScoreSubmission, RankingRow, HighScorePost

**LevelDefinition**:
A remotely published or bundled level configuration identified by `(gameId, levelId)` using a single generic envelope and a variant-specific payload section (`RF-013`, `UC-019`).
_Avoid_: MapFile, StageConfig, PuzzleJson

**PlayerAccount**:
An authenticated user identity owning isolated **Progress** records per `gameId` (`BR-G5`), distinct from an unauthenticated guest session (`BR-G1`).
_Avoid_: AccountProfile, ClientUser, Gamer

### Board & Geometry (Shared Coordinate & Level Schema Vocabulary)

**Coord**:
An axial coordinate pair `(q, r)` identifying a position in an infinite pointy-top hexagonal plane, with implied third coordinate `s = -q - r` and screen-down `+r`.
_Avoid_: Point, Position, Index, CellKey

**Topology**:
The geometric rules of a grid — directions, neighbor adjacency, clockwise 60° rotation, and axis alignment — independent of grid boundaries or contents.
_Avoid_: CoordinateSystem, GridMath

**Shape**:
The finite set of valid **Coord** positions that define a **Board**'s playable boundaries (such as the target figure in a `hexa_fit` **LevelDefinition**).
_Avoid_: Bounds, Mask, Layout

**Line**:
An ordered sequence of all **Coord** positions within a **Shape** that share a constant axis coordinate (`q`, `r`, or `s`).
_Avoid_: Row, Column, Strip, Axis

**Board**:
An immutable grid combining a **Topology**, a **Shape**, and the current values placed at occupied **Coord** positions.
_Avoid_: Grid, TileMap, Matrix

**Piece**:
An immutable composite of cell values at relative **Coord** offsets, treated as a single unit for placement, rotation, and `hexa_fit` level area validation (sum of piece areas == **Shape** area).
_Avoid_: Block, Shape (when referring to a movable polyhex), Cluster

### Turn Execution & Lifecycle (Client Domain Context)

**Move**:
A single player intent submitted to the engine during play.
_Avoid_: Action, Input, Command (when referring to the player's intent)

**Transition**:
One atomic change to a **GameState** together with the domain events it produced, arising either from applying a **Move** or from a single resolution step.
_Avoid_: StepResult, Delta, Mutation

**Turn**:
One complete engine cycle — validating a **Move**, applying it, running resolution steps to stability, scoring the delta, evaluating win/loss outcome, and publishing events.
_Avoid_: Round, Tick, Step

**GameState**:
The variant-specific immutable play state at a point in time, always owning a **Board**.
_Avoid_: WorldState, Model, Snapshot

**GameSession**:
The variant-agnostic runtime envelope pairing a **GameState** with accumulated score, win/loss status, and move count.
_Avoid_: Match, Run, GameContext

**GamePhase**:
The engine's lifecycle state (`Playing`, `Resolving`, `Paused`, `Victory`, `GameOver`) that determines which operations are currently permitted.
_Avoid_: ScreenState, Mode, GameStatus

**Rejection**:
A machine-readable domain reason explaining why a **Move** or domain operation was not accepted, carrying no localized UI text.
_Avoid_: Error, Exception, FailureMessage

**GameSnapshot**:
An immutable point-in-time capture of a **GameSession** and its randomness state, used to restore prior state on undo, redo, or session resumption.
_Avoid_: Checkpoint, SaveState, Memento

**SavedSession**:
An in-progress resumable **GameSession** stored for an endless **GameVariant** together with its initial seed and **GameSnapshot**, allowing the player to continue or discard it on re-entry.
_Avoid_: Autosave, SuspendedMatch, ResumeData
