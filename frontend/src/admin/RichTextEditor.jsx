import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import { Bold, Code2, Heading2, Heading3, Italic, Link2, List, ListOrdered, Quote, Redo2, Undo2 } from "lucide-react";

export default function RichTextEditor({ value, onChange }) {
  const editor = useEditor({
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] } }), Link.configure({ openOnClick: false })],
    content: value || "",
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });
  if (!editor) return null;

  const setLink = () => {
    const prev = editor.getAttributes("link").href || "https://";
    const url = window.prompt("Link address", prev);
    if (url === null) return;
    const trimmed = url.trim();
    if (trimmed === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    if (!/^(https?:\/\/|mailto:|\/)/i.test(trimmed)) {
      window.alert("Enter a link starting with https://, http://, mailto:, or /");
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: trimmed }).run();
  };

  const Btn = ({ label, icon: Icon, run, active }) => (
    <button type="button" title={label} aria-label={label} onClick={run}
      className={`grid h-8 w-8 place-items-center rounded ${active ? "bg-night text-paper" : "hover:bg-mist"}`}>
      <Icon className="h-4 w-4" />
    </button>
  );
  const c = () => editor.chain().focus();
  return (
    <div className="editor">
      <div className="flex flex-wrap gap-1 rounded-t border border-mist bg-paper p-1.5">
        <Btn label="Bold" icon={Bold} run={() => c().toggleBold().run()} active={editor.isActive("bold")} />
        <Btn label="Italic" icon={Italic} run={() => c().toggleItalic().run()} active={editor.isActive("italic")} />
        <Btn label="Heading" icon={Heading2} run={() => c().toggleHeading({ level: 2 }).run()} active={editor.isActive("heading", { level: 2 })} />
        <Btn label="Subheading" icon={Heading3} run={() => c().toggleHeading({ level: 3 }).run()} active={editor.isActive("heading", { level: 3 })} />
        <Btn label="Bulleted list" icon={List} run={() => c().toggleBulletList().run()} active={editor.isActive("bulletList")} />
        <Btn label="Numbered list" icon={ListOrdered} run={() => c().toggleOrderedList().run()} active={editor.isActive("orderedList")} />
        <Btn label="Quote" icon={Quote} run={() => c().toggleBlockquote().run()} active={editor.isActive("blockquote")} />
        <Btn label="Code block" icon={Code2} run={() => c().toggleCodeBlock().run()} active={editor.isActive("codeBlock")} />
        <Btn label="Link" icon={Link2} run={setLink} active={editor.isActive("link")} />
        <Btn label="Undo" icon={Undo2} run={() => c().undo().run()} />
        <Btn label="Redo" icon={Redo2} run={() => c().redo().run()} />
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
