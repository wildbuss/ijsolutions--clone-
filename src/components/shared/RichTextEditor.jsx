import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import UnderlineExt from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import TextStyle from '@tiptap/extension-text-style';
import { Color } from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import {
  Bold, Italic, Underline as UnderlineIcon, Strikethrough,
  List, ListOrdered, AlignLeft, AlignCenter, AlignRight, AlignJustify,
  Quote, RemoveFormatting, Indent, Outdent,
  Heading1, Heading2, Heading3,
  Palette, Highlighter,
} from 'lucide-react';

/**
 * RichTextEditor — composant unique de formatage pour toute l'application.
 * Props: value (string HTML), onChange (fn), placeholder (string), rows (number), disabled (bool)
 */
export default function RichTextEditor({ value, onChange, placeholder = '', rows = 4, disabled = false }) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      UnderlineExt,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
    ],
    content: value || '',
    editable: !disabled,
    onUpdate: ({ editor }) => onChange && onChange(editor.getHTML()),
  });

  if (!editor) return null;

  const btn = (active = false) =>
    `p-1.5 rounded text-xs transition-colors ${
      active
        ? 'bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400'
        : 'hover:bg-muted text-muted-foreground hover:text-foreground'
    }`;

  const Sep = () => <div className="w-px h-4 bg-border mx-1 flex-shrink-0" />;

  return (
    <div className={`border border-input rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-ring ${disabled ? 'opacity-60 pointer-events-none' : ''}`}>
      {/* ── Toolbar ── */}
      <div className="flex items-center gap-0.5 px-2 py-1.5 bg-muted/30 border-b border-border flex-wrap">

        {/* Texte de base */}
        <button type="button" onClick={() => editor.chain().focus().toggleBold().run()}
          className={btn(editor.isActive('bold'))} title="Gras"><Bold className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleItalic().run()}
          className={btn(editor.isActive('italic'))} title="Italique"><Italic className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleUnderline().run()}
          className={btn(editor.isActive('underline'))} title="Souligné"><UnderlineIcon className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleStrike().run()}
          className={btn(editor.isActive('strike'))} title="Barré"><Strikethrough className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => editor.chain().focus().clearNodes().unsetAllMarks().run()}
          className={btn()} title="Effacer le formatage"><RemoveFormatting className="w-3.5 h-3.5" /></button>

        <Sep />

        {/* Titres */}
        <button type="button" onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          className={btn(editor.isActive('heading', { level: 1 }))} title="Titre 1"><Heading1 className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          className={btn(editor.isActive('heading', { level: 2 }))} title="Titre 2"><Heading2 className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          className={btn(editor.isActive('heading', { level: 3 }))} title="Titre 3"><Heading3 className="w-3.5 h-3.5" /></button>

        <Sep />

        {/* Listes et structure */}
        <button type="button" onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={btn(editor.isActive('bulletList'))} title="Liste à puces"><List className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={btn(editor.isActive('orderedList'))} title="Liste numérotée"><ListOrdered className="w-3.5 h-3.5" /></button>
        <button type="button"
          onClick={() => { if (editor.can().sinkListItem('listItem')) editor.chain().focus().sinkListItem('listItem').run(); }}
          className={btn()} title="Augmenter le retrait"><Indent className="w-3.5 h-3.5" /></button>
        <button type="button"
          onClick={() => { if (editor.can().liftListItem('listItem')) editor.chain().focus().liftListItem('listItem').run(); }}
          className={btn()} title="Réduire le retrait"><Outdent className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleBlockquote().run()}
          className={btn(editor.isActive('blockquote'))} title="Citation"><Quote className="w-3.5 h-3.5" /></button>

        <Sep />

        {/* Alignement */}
        <button type="button" onClick={() => editor.chain().focus().setTextAlign('left').run()}
          className={btn(editor.isActive({ textAlign: 'left' }))} title="Aligner à gauche"><AlignLeft className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => editor.chain().focus().setTextAlign('center').run()}
          className={btn(editor.isActive({ textAlign: 'center' }))} title="Centrer"><AlignCenter className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => editor.chain().focus().setTextAlign('right').run()}
          className={btn(editor.isActive({ textAlign: 'right' }))} title="Aligner à droite"><AlignRight className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => editor.chain().focus().setTextAlign('justify').run()}
          className={btn(editor.isActive({ textAlign: 'justify' }))} title="Justifier"><AlignJustify className="w-3.5 h-3.5" /></button>

        <Sep />

        {/* Couleurs */}
        <label className={btn()} title="Couleur du texte" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}>
          <Palette className="w-3.5 h-3.5" />
          <input type="color" className="sr-only" defaultValue="#000000"
            onChange={(e) => editor.chain().focus().setColor(e.target.value).run()} />
        </label>
        <label className={btn()} title="Couleur de fond (surlignage)" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}>
          <Highlighter className="w-3.5 h-3.5" />
          <input type="color" className="sr-only" defaultValue="#fef08a"
            onChange={(e) => editor.chain().focus().setHighlight({ color: e.target.value }).run()} />
        </label>
      </div>

      {/* ── Zone de texte ── */}
      <div
        className="px-3 py-2 bg-background text-sm rte-editor"
        style={{ minHeight: `${rows * 1.6}rem` }}
      >
        <EditorContent editor={editor} className="outline-none" placeholder={placeholder} />
      </div>

      {/* ── Styles ProseMirror (reset Tailwind) ── */}
      <style>{`
        .rte-editor .ProseMirror { outline: none; min-height: inherit; }
        .rte-editor .ProseMirror p.is-editor-empty:first-child::before {
          content: attr(data-placeholder); float: left;
          color: #9ca3af; pointer-events: none; height: 0;
        }
        .rte-editor .ProseMirror ul  { list-style: disc    !important; padding-left: 1.4rem !important; margin: 0.4rem 0 !important; }
        .rte-editor .ProseMirror ol  { list-style: decimal !important; padding-left: 1.4rem !important; margin: 0.4rem 0 !important; }
        .rte-editor .ProseMirror li  { display: list-item  !important; margin: 0.15rem 0 !important; }
        .rte-editor .ProseMirror blockquote {
          border-left: 3px solid #E87722 !important; padding-left: 0.9rem !important;
          color: #6b7280 !important; margin: 0.4rem 0 !important; font-style: italic !important;
        }
        .rte-editor .ProseMirror p        { margin: 0.2rem 0; }
        .rte-editor .ProseMirror h1       { font-size: 1.4em; font-weight: 700; margin: 0.4rem 0; }
        .rte-editor .ProseMirror h2       { font-size: 1.2em; font-weight: 600; margin: 0.3rem 0; }
        .rte-editor .ProseMirror h3       { font-size: 1.05em; font-weight: 600; margin: 0.3rem 0; }
        .rte-editor .ProseMirror strong   { font-weight: 700; }
        .rte-editor .ProseMirror em       { font-style: italic; }
        .rte-editor .ProseMirror u        { text-decoration: underline; }
        .rte-editor .ProseMirror s        { text-decoration: line-through; }
        .rte-editor .ProseMirror mark     { padding: 0.1em 0.2em; border-radius: 2px; }
        .rte-editor .ProseMirror [style*="text-align: center"]  { text-align: center !important; }
        .rte-editor .ProseMirror [style*="text-align: right"]   { text-align: right  !important; }
        .rte-editor .ProseMirror [style*="text-align: left"]    { text-align: left   !important; }
        .rte-editor .ProseMirror [style*="text-align: justify"] { text-align: justify !important; }
      `}</style>
    </div>
  );
}