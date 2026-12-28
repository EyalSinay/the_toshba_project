'use client';

import {
  Bold,
  BookOpen,
  Heading,
  Italic,
  Link2,
  List,
  ListOrdered,
  Table,
  Tag,
  TextQuote,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import type { PanelType } from '@/ui/extensions/keyboard-triggers';
import { insertTable } from '@/ui/extensions/table';

const PANELS: Array<{ panel: PanelType; label: string; icon: LucideIcon; title: string }> = [
  { panel: 'sources', label: 'מקור', icon: BookOpen, title: 'הוספת מקור (Shift+2)' },
  { panel: 'topics', label: 'נושא', icon: Tag, title: 'הוספת נושא (Shift+3)' },
  { panel: 'references', label: 'הפניה', icon: Link2, title: 'הוספת הפניה למאמר (Shift+4)' },
  { panel: 'sages', label: 'חכם', icon: UserRound, title: 'הוספת חכם (Shift+5)' },
];

type Command = 'bold' | 'italic' | 'heading' | 'bulletList' | 'orderedList' | 'blockquote';

const FORMATS: Array<{
  name: Command;
  icon: LucideIcon;
  /** Drawn for left-to-right text, so it is mirrored. */
  mirrored?: boolean;
  title: string;
  run: (editor: Editor) => void;
}> = [
  {
    name: 'bold',
    icon: Bold,
    title: 'מודגש (Ctrl+B)',
    run: (editor) => editor.chain().focus().toggleBold().run(),
  },
  {
    name: 'italic',
    icon: Italic,
    title: 'נטוי (Ctrl+I)',
    run: (editor) => editor.chain().focus().toggleItalic().run(),
  },
  {
    name: 'heading',
    icon: Heading,
    title: 'כותרת משנה',
    run: (editor) => editor.chain().focus().toggleHeading({ level: 2 }).run(),
  },
  {
    name: 'bulletList',
    icon: List,
    mirrored: true,
    title: 'רשימת תבליטים',
    run: (editor) => editor.chain().focus().toggleBulletList().run(),
  },
  {
    name: 'orderedList',
    icon: ListOrdered,
    title: 'רשימה ממוספרת',
    run: (editor) => editor.chain().focus().toggleOrderedList().run(),
  },
  {
    name: 'blockquote',
    icon: TextQuote,
    mirrored: true,
    title: 'פסקת ציטוט',
    run: (editor) => editor.chain().focus().toggleBlockquote().run(),
  },
];

const TABLE_COMMANDS: Array<{ label: string; title: string; run: (editor: Editor) => void }> = [
  {
    label: '+ שורה',
    title: 'הוספת שורה מתחת',
    run: (editor) => editor.chain().focus().addRowAfter().run(),
  },
  {
    label: '+ עמודה',
    title: 'הוספת עמודה משמאל',
    run: (editor) => editor.chain().focus().addColumnAfter().run(),
  },
  {
    label: '− שורה',
    title: 'מחיקת השורה',
    run: (editor) => editor.chain().focus().deleteRow().run(),
  },
  {
    label: '− עמודה',
    title: 'מחיקת העמודה',
    run: (editor) => editor.chain().focus().deleteColumn().run(),
  },
  {
    label: 'מיזוג',
    title: 'מיזוג או פיצול של תאים',
    run: (editor) => editor.chain().focus().mergeOrSplit().run(),
  },
  {
    label: 'מחיקת טבלה',
    title: 'מחיקת הטבלה כולה',
    run: (editor) => editor.chain().focus().deleteTable().run(),
  },
];

interface EditorToolbarProps {
  editor: Editor;
  onOpenPanel: (panel: PanelType) => void;
  /** More things to insert. */
  children?: ReactNode;
}

export function EditorToolbar({ editor, onOpenPanel, children }: EditorToolbarProps) {
  const { active, inTable } = useEditorState({
    editor,
    selector: () => ({
      active: FORMATS.filter(({ name }) => editor.isActive(name)).map(({ name }) => name),
      inTable: editor.isActive('table'),
    }),
  });

  return (
    <div
      role="toolbar"
      aria-label="עריכה"
      className="flex flex-wrap items-center gap-1 rounded-t-lg border-b border-gray-200 bg-gray-50 p-1.5"
    >
      {PANELS.map(({ panel, label, icon: Icon, title }) => (
        <ToolbarButton key={panel} title={title} onClick={() => onOpenPanel(panel)}>
          <Icon className="size-4" />
          {label}
        </ToolbarButton>
      ))}
      {children}
      <ToolbarButton title="הוספת טבלה (Shift+6)" onClick={() => insertTable(editor)}>
        <Table className="size-4" />
        טבלה
      </ToolbarButton>
      <span className="mx-1 h-5 w-px bg-gray-300" />
      {FORMATS.map(({ name, icon: Icon, mirrored, title, run }) => (
        <ToolbarButton
          key={name}
          title={title}
          pressed={active.includes(name)}
          onClick={() => run(editor)}
        >
          <Icon className={mirrored ? 'size-4 -scale-x-100' : 'size-4'} />
        </ToolbarButton>
      ))}
      {inTable && (
        <>
          <span className="mx-1 h-5 w-px bg-gray-300" />
          {TABLE_COMMANDS.map(({ label, title, run }) => (
            <ToolbarButton key={label} title={title} onClick={() => run(editor)}>
              {label}
            </ToolbarButton>
          ))}
        </>
      )}
    </div>
  );
}

interface ToolbarButtonProps {
  /** Shown on hover. It is also the name of a button that has only an icon. */
  title: string;
  onClick: () => void;
  pressed?: boolean;
  disabled?: boolean;
  children: ReactNode;
}

export function ToolbarButton({ title, onClick, pressed, disabled, children }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      title={title}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex min-h-7 items-center gap-1.5 rounded px-2 py-1 text-sm text-gray-700 transition-colors hover:bg-gray-200 disabled:opacity-50 aria-pressed:bg-blue-100 aria-pressed:text-blue-800"
    >
      {children}
    </button>
  );
}
