import { CreateUsersTable1764806400000 } from './1764806400000-CreateUsersTable';
import { CreateProgressTables1764806500000 } from './1764806500000-CreateProgressTables';
import { CreateLevelsTable1764806600000 } from './1764806600000-CreateLevelsTable';
import { AddLevelParSecondsAndLevelIdConstraints1765497600000 } from './1765497600000-AddLevelParSecondsAndLevelIdConstraints';

export const MIGRATIONS = [
  CreateUsersTable1764806400000,
  CreateProgressTables1764806500000,
  CreateLevelsTable1764806600000,
  AddLevelParSecondsAndLevelIdConstraints1765497600000,
];
