import { Extension } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import { insertTable } from './table';

/** What the insert panel can add. */
export type PanelType = 'sources' | 'topics' | 'references' | 'sages';

declare module '@tiptap/core' {
  interface EditorEvents {
    openPanel: PanelType;
  }
}

const PANEL_BY_KEY: Record<string, PanelType> = {
  Digit2: 'sources',
  Digit3: 'topics',
  Digit4: 'references',
  Digit5: 'sages',
};

/**
 * Shift+2 to Shift+5 open an insert panel and Shift+6 inserts a table. The
 * physical key is compared, because the character typed depends on the
 * keyboard layout.
 */
export const KeyboardTriggersExtension = Extension.create({
  name: 'keyboardTriggers',

  addProseMirrorPlugins() {
    const { editor } = this;
    return [
      new Plugin({
        props: {
          handleKeyDown(_view, event) {
            if (!event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return false;
            if (event.code === 'Digit6') {
              insertTable(editor);
              return true;
            }
            const panel = PANEL_BY_KEY[event.code];
            if (!panel) return false;
            editor.emit('openPanel', panel);
            return true;
          },
        },
      }),
    ];
  },
});
