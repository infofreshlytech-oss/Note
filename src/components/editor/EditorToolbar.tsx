import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode, type Ref, type RefObject } from 'react';
import { useEditorState, type Editor } from '@tiptap/react';
import {
  Bold,
  Italic,
  Link as LinkIcon,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  Pilcrow,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
  Unlink,
} from 'lucide-react';
import { MOD_KEY, SHIFT_KEY } from '../../lib/platform';
import { FloatingPanel } from '../Floating';

/** Turns user input into a safe absolute URL, or null when it is not usable. */
export function normalizeUrl(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  if (/^mailto:/i.test(value)) {
    const address = value.slice(7).trim();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) ? value : null;
  }
  if (/^tel:/i.test(value)) {
    const number = value.slice(4).trim();
    return /^[+\d][\d\s().-]{4,}$/.test(number) ? value : null;
  }
  // Refuse unusual schemes such as javascript:, data: or file:.
  if (/^[a-z][a-z0-9+.-]*:/i.test(value) && !/^https?:/i.test(value)) return null;
  const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(candidate);
    const host = url.hostname;
    if (!host) return null;
    if (!host.includes('.') && host !== 'localhost') return null;
    return url.href;
  } catch {
    return null;
  }
}

interface ToolButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'className' | 'type' | 'children'> {
  active?: boolean;
  pressed?: boolean;
  label: string;
  onClick: () => void;
  children: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

function ToolButton({ active = false, pressed, label, onClick, children, ref, ...rest }: ToolButtonProps) {
  return (
    <button
      {...rest}
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={`tool-btn${active ? ' is-active' : ''}`}
      // Keep the editor's text selection when a toolbar button is pressed.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

interface LinkPanelProps {
  editor: Editor;
  anchorRef: RefObject<HTMLElement | null>;
  open: boolean;
  onClose: () => void;
}

function LinkPanel({ editor, anchorRef, open, onClose }: LinkPanelProps) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [hadLink, setHadLink] = useState(false);

  useEffect(() => {
    if (!open) return;
    const { from, to, empty } = editor.state.selection;
    const onLink = editor.isActive('link');
    const currentHref = (editor.getAttributes('link') as { href?: string }).href ?? '';
    let initial = '';
    if (onLink) {
      initial = currentHref;
    } else if (!empty) {
      const selected = editor.state.doc.textBetween(from, to, ' ').trim();
      if (/^https?:\/\/\S+$/i.test(selected) || /^[\w-]+(\.[\w-]+)+([/?#]\S*)?$/.test(selected)) {
        initial = selected;
      }
    }
    setUrl(initial);
    setError(null);
    setHadLink(onLink);
  }, [open, editor]);

  const apply = () => {
    const raw = url.trim();
    if (!raw) {
      if (hadLink) {
        editor.chain().focus().extendMarkRange('link').unsetLink().run();
        onClose();
      } else {
        setError('Enter a web address first.');
      }
      return;
    }
    const href = normalizeUrl(raw);
    if (!href) {
      setError('That doesn’t look like a valid address. Try example.com or https://example.com.');
      return;
    }
    const { empty } = editor.state.selection;
    const chain = editor.chain().focus();
    if (hadLink) {
      chain.extendMarkRange('link').setLink({ href }).run();
    } else if (empty) {
      chain.insertContent({ type: 'text', text: raw, marks: [{ type: 'link', attrs: { href } }] }).run();
    } else {
      chain.setLink({ href }).run();
    }
    onClose();
  };

  const remove = () => {
    editor.chain().focus().extendMarkRange('link').unsetLink().run();
    onClose();
  };

  return (
    <FloatingPanel
      anchorRef={anchorRef}
      open={open}
      onClose={onClose}
      align="start"
      className="link-panel"
      role="dialog"
      ariaLabel="Add or edit link"
    >
      <form
        className="link-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          apply();
        }}
      >
        <label className="field-label" htmlFor="link-url-input">
          Link address
        </label>
        <input
          id="link-url-input"
          className={`input input-sm${error ? ' has-error' : ''}`}
          type="text"
          inputMode="url"
          placeholder="https://example.com"
          value={url}
          autoFocus
          autoComplete="off"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'link-url-error' : undefined}
          onChange={(event) => {
            setUrl(event.target.value);
            if (error) setError(null);
          }}
        />
        {error && (
          <p id="link-url-error" className="field-error" role="alert">
            {error}
          </p>
        )}
        <div className="link-form-actions">
          {hadLink && (
            <button type="button" className="btn btn-ghost btn-sm text-danger" onClick={remove}>
              <Unlink size={14} aria-hidden="true" /> Remove
            </button>
          )}
          <span className="grow" />
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary btn-sm">
            {hadLink ? 'Update link' : 'Add link'}
          </button>
        </div>
      </form>
    </FloatingPanel>
  );
}

/** Formatting toolbar shown above the writing area. */
export function EditorToolbar({ editor }: { editor: Editor }) {
  const [linkOpen, setLinkOpen] = useState(false);
  const linkButtonRef = useRef<HTMLButtonElement>(null);

  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current.isActive('bold'),
      italic: current.isActive('italic'),
      underline: current.isActive('underline'),
      strike: current.isActive('strike'),
      paragraph: current.isActive('paragraph'),
      h1: current.isActive('heading', { level: 1 }),
      h2: current.isActive('heading', { level: 2 }),
      h3: current.isActive('heading', { level: 3 }),
      bulletList: current.isActive('bulletList'),
      orderedList: current.isActive('orderedList'),
      taskList: current.isActive('taskList'),
      blockquote: current.isActive('blockquote'),
      link: current.isActive('link'),
      canUndo: current.can().undo(),
      canRedo: current.can().redo(),
    }),
  });

  const chain = () => editor.chain().focus();

  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      <div className="tool-group">
        <ToolButton
          label={`Bold (${MOD_KEY}+B)`}
          pressed={state.bold}
          active={state.bold}
          onClick={() => chain().toggleBold().run()}
        >
          <Bold size={17} aria-hidden="true" />
        </ToolButton>
        <ToolButton
          label={`Italic (${MOD_KEY}+I)`}
          pressed={state.italic}
          active={state.italic}
          onClick={() => chain().toggleItalic().run()}
        >
          <Italic size={17} aria-hidden="true" />
        </ToolButton>
        <ToolButton
          label={`Underline (${MOD_KEY}+U)`}
          pressed={state.underline}
          active={state.underline}
          onClick={() => chain().toggleUnderline().run()}
        >
          <Underline size={17} aria-hidden="true" />
        </ToolButton>
        <ToolButton
          label={`Strikethrough (${MOD_KEY}+${SHIFT_KEY}+S)`}
          pressed={state.strike}
          active={state.strike}
          onClick={() => chain().toggleStrike().run()}
        >
          <Strikethrough size={17} aria-hidden="true" />
        </ToolButton>
      </div>

      <span className="tool-sep" aria-hidden="true" />

      <div className="tool-group">
        <ToolButton
          label="Paragraph"
          pressed={state.paragraph}
          active={state.paragraph}
          onClick={() => chain().setParagraph().run()}
        >
          <Pilcrow size={17} aria-hidden="true" />
        </ToolButton>
        <ToolButton
          label="Heading 1"
          pressed={state.h1}
          active={state.h1}
          onClick={() => chain().toggleHeading({ level: 1 }).run()}
        >
          <span className="tool-letter" aria-hidden="true">
            H1
          </span>
        </ToolButton>
        <ToolButton
          label="Heading 2"
          pressed={state.h2}
          active={state.h2}
          onClick={() => chain().toggleHeading({ level: 2 }).run()}
        >
          <span className="tool-letter" aria-hidden="true">
            H2
          </span>
        </ToolButton>
        <ToolButton
          label="Heading 3"
          pressed={state.h3}
          active={state.h3}
          onClick={() => chain().toggleHeading({ level: 3 }).run()}
        >
          <span className="tool-letter" aria-hidden="true">
            H3
          </span>
        </ToolButton>
      </div>

      <span className="tool-sep" aria-hidden="true" />

      <div className="tool-group">
        <ToolButton
          label="Bulleted list"
          pressed={state.bulletList}
          active={state.bulletList}
          onClick={() => chain().toggleBulletList().run()}
        >
          <List size={17} aria-hidden="true" />
        </ToolButton>
        <ToolButton
          label="Numbered list"
          pressed={state.orderedList}
          active={state.orderedList}
          onClick={() => chain().toggleOrderedList().run()}
        >
          <ListOrdered size={17} aria-hidden="true" />
        </ToolButton>
        <ToolButton
          label="Checklist"
          pressed={state.taskList}
          active={state.taskList}
          onClick={() => chain().toggleTaskList().run()}
        >
          <ListChecks size={17} aria-hidden="true" />
        </ToolButton>
        <ToolButton
          label="Quote"
          pressed={state.blockquote}
          active={state.blockquote}
          onClick={() => chain().toggleBlockquote().run()}
        >
          <Quote size={17} aria-hidden="true" />
        </ToolButton>
      </div>

      <span className="tool-sep" aria-hidden="true" />

      <div className="tool-group">
        <ToolButton
          ref={linkButtonRef}
          label={state.link ? 'Edit link' : 'Add link'}
          pressed={state.link || linkOpen}
          active={state.link || linkOpen}
          aria-haspopup="dialog"
          aria-expanded={linkOpen}
          onClick={() => setLinkOpen((value) => !value)}
        >
          <LinkIcon size={17} aria-hidden="true" />
        </ToolButton>
        <ToolButton label="Divider" onClick={() => chain().setHorizontalRule().run()}>
          <Minus size={17} aria-hidden="true" />
        </ToolButton>
      </div>

      <span className="tool-sep" aria-hidden="true" />

      <div className="tool-group">
        <ToolButton label={`Undo (${MOD_KEY}+Z)`} disabled={!state.canUndo} onClick={() => chain().undo().run()}>
          <Undo2 size={17} aria-hidden="true" />
        </ToolButton>
        <ToolButton
          label={`Redo (${MOD_KEY}+${SHIFT_KEY}+Z)`}
          disabled={!state.canRedo}
          onClick={() => chain().redo().run()}
        >
          <Redo2 size={17} aria-hidden="true" />
        </ToolButton>
      </div>

      <LinkPanel editor={editor} anchorRef={linkButtonRef} open={linkOpen} onClose={() => setLinkOpen(false)} />
    </div>
  );
}
