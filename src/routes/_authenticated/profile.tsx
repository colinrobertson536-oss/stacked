import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Download, Trash2, Upload } from "lucide-react";
import { PageHeader } from "@/components/magic/PageHeader";
import { useLoveNote } from "@/components/magic/LoveNote";
import { ThemePicker } from "@/components/magic/ThemePicker";
import { ReminderCard } from "@/components/magic/ReminderCard";
import { DuplicateFinder } from "@/components/magic/DuplicateFinder";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { db } from "@/lib/db/client";
import { exportLibrary, importLibrary } from "@/lib/db/client";
import {
  DEFAULT_LOVE_NOTES,
  saveSettings,
  useCustomShelves,
  useInvalidate,
  useSettings,
  type LoveNotes,
} from "@/lib/library";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "Profile · Stacked" }] }),
  component: ProfilePage,
});

const NOTE_FIELDS: { key: keyof LoveNotes; label: string }[] = [
  { key: "finish", label: "When you finish a book" },
  { key: "streak3", label: "3-day streak" },
  { key: "streak7", label: "7-day streak" },
  { key: "streak30", label: "30-day streak" },
  { key: "streak100", label: "100-day streak" },
];

function ProfilePage() {
  const settings = useSettings();
  const shelves = useCustomShelves();
  const invalidate = useInvalidate();
  const { reveal } = useLoveNote();
  const [goal, setGoal] = useState(30);
  const [notes, setNotes] = useState<LoveNotes>(DEFAULT_LOVE_NOTES);

  useEffect(() => {
    if (settings.data) {
      setGoal(settings.data.yearly_goal);
      setNotes(settings.data.love_notes);
    }
  }, [settings.data]);

  async function save() {
    try {
      await saveSettings({ yearly_goal: Math.max(1, goal), love_notes: notes });
      await invalidate("settings");
      toast.success("Your settings are saved ✦");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save");
    }
  }

  async function deleteShelf(id: string, name: string) {
    if (!confirm(`Delete the shelf "${name}"? Books stay in your library.`)) return;
    const { error } = await db.from("custom_shelves").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    invalidate("custom_shelves");
  }

  async function backup() {
    const blob = new Blob([await exportLibrary()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `grimoire-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast.success("Backup saved to your Downloads ✦");
  }

  async function restore(file: File) {
    if (!confirm("Restore this backup? It replaces everything currently in your library.")) return;
    try {
      const n = await importLibrary(await file.text());
      await invalidate("books", "sessions", "quotes", "decorations", "custom_shelves", "settings");
      toast.success(`Restored ${n} books ✦`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't read that file");
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Profile" subtitle="Stored privately on this device" />

      <ThemePicker />

      <ReminderCard />

      <section className="tarot space-y-3 p-4">
        <h2 className="font-display text-xs uppercase tracking-[0.25em] text-gold">
          Yearly reading goal
        </h2>
        <div className="flex items-center gap-3">
          <Input
            type="number"
            inputMode="numeric"
            value={goal}
            onChange={(e) => setGoal(Number(e.target.value) || 0)}
            className="w-24 text-center"
          />
          <span className="font-serif text-lg italic">books this year</span>
        </div>
      </section>

      <section className="tarot space-y-3 p-4">
        <h2 className="font-display text-xs uppercase tracking-[0.25em] text-gold">
          Milestone messages 💌
        </h2>
        <p className="font-serif text-base italic text-muted-foreground">
          Shown as a little celebration at each milestone. Write your own.
        </p>
        {NOTE_FIELDS.map((f) => (
          <label key={f.key} className="block text-sm text-muted-foreground">
            <span className="flex items-center justify-between">
              {f.label}
              <button
                type="button"
                className="text-xs text-rose underline"
                onClick={() => reveal(notes[f.key], f.label)}
              >
                Preview
              </button>
            </span>
            <Textarea
              rows={2}
              value={notes[f.key]}
              onChange={(e) => setNotes((n) => ({ ...n, [f.key]: e.target.value }))}
              className="font-serif mt-1 text-base text-foreground"
            />
          </label>
        ))}
      </section>

      <Button onClick={save} className="bg-magic glow w-full rounded-full py-6 font-display">
        Save settings
      </Button>

      <section className="tarot space-y-2 p-4">
        <h2 className="font-display text-xs uppercase tracking-[0.25em] text-gold">
          Custom shelves
        </h2>
        {(shelves.data ?? []).length === 0 && (
          <p className="font-serif italic text-muted-foreground">
            Create shelves from any book's page.
          </p>
        )}
        <ul className="divide-y divide-border">
          {(shelves.data ?? []).map((s) => (
            <li key={s.id} className="flex items-center justify-between py-2">
              <span>❦ {s.name}</span>
              <button
                onClick={() => deleteShelf(s.id, s.name)}
                aria-label={`Delete ${s.name}`}
                className="text-muted-foreground"
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <Link to="/quotes" className="tarot flex items-center gap-3 p-4">
        <span className="text-xl">🫙</span>
        <span>
          <span className="block">Quote jar</span>
          <span className="font-serif text-sm italic text-muted-foreground">
            Every line you've saved
          </span>
        </span>
      </Link>

      <DuplicateFinder />

      <Link to="/import" className="tarot flex items-center gap-3 p-4">
        <Upload className="size-5 text-rose" />
        <span>
          <span className="block">Import from Goodreads or StoryGraph</span>
          <span className="font-serif text-sm italic text-muted-foreground">
            Bring in or refresh your whole library
          </span>
        </span>
      </Link>

      <section className="tarot space-y-3 p-4">
        <h2 className="font-display text-xs uppercase tracking-[0.25em] text-gold">
          Back up your library
        </h2>
        <p className="font-serif text-base italic text-muted-foreground">
          Your books live in this browser on this computer. Save a backup file now and then, and
          restore it here or on another computer.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={backup} className="bg-magic rounded-full">
            <Download className="size-4" /> Save backup
          </Button>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-border px-4 py-2 text-sm">
            <Upload className="size-4" /> Restore backup
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void restore(f);
              }}
            />
          </label>
        </div>
      </section>
    </div>
  );
}
