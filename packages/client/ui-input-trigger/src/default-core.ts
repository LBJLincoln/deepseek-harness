/**
 * Default {@link InputTriggerCore} for hosts that mount `InputTriggerService`
 * without plugin config. Lives outside `src/client/` so the client domain
 * graph sees only a top-level shared import; the assembly file (`client/index.ts`)
 * still supplies the same functions explicitly.
 */
import type { InputTriggerCore } from './client/controller.ts'
import { detectTrigger } from './core/detect.ts'
import { MENU_CLOSED, menuReduce, seedGroups } from './core/menu.ts'

/** The pure detection and menu-reduction functions with the closed menu state. */
export const DEFAULT_INPUT_TRIGGER_CORE: InputTriggerCore = {
  detectTrigger,
  menuReduce,
  seedGroups,
  menuClosed: MENU_CLOSED,
}
