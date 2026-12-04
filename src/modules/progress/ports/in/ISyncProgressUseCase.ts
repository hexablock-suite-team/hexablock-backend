import { IUseCase } from '../../../../shared/ports/in';
import { PlayerProgressResult, SyncProgressCommand } from './ProgressTypes';

export const SYNC_PROGRESS_USE_CASE = Symbol('ISyncProgressUseCase');

export type ISyncProgressUseCase = IUseCase<SyncProgressCommand, PlayerProgressResult>;
