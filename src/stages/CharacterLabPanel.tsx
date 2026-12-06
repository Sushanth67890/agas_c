import { useState } from 'react';
import {
  UserPlus,
  Copy,
  Trash2,
  ImagePlus,
  Loader2,
  Wand2,
  Save,
  X,
} from 'lucide-react';
import {
  makeSafeId,
  type Character,
  type CharacterRole,
} from '@/types/story';
import { useStoryStore } from '@/store/storyStore';
import { generateImage } from '@/services/storyApi';
import { ApiFailure } from '@/services/apiClient';
import { saveImageBlob, getImageBlob } from '@/storage/sessionRepository';
import { GlassPanel } from '@/components/GlassPanel';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ConfirmDialog } from '@/components/ConfirmDialog';

const ROLES: CharacterRole[] = ['Main character', 'Supporting character', 'Antagonist', 'Narrator'];

const ROLE_BADGE: Record<CharacterRole, string> = {
  'Main character': 'bg-primary/20 text-primary-bright',
  'Supporting character': 'bg-cyan-accent/15 text-cyan-accent',
  Antagonist: 'bg-red-500/15 text-red-300',
  Narrator: 'bg-amber-500/15 text-amber-300',
};

const EMPTY_FORM = {
  name: '',
  role: 'Supporting character' as CharacterRole,
  ageRange: '',
  personality: '',
  strengths: '',
  weaknesses: '',
  goals: '',
  specialAbilities: '',
  face: '',
  hair: '',
  clothing: '',
  body: '',
  distinctiveFeatures: '',
  colorPalette: '',
  facialExpressions: '',
  relationships: '',
  continuityRules: '',
};

type FormShape = typeof EMPTY_FORM;

function toForm(character: Character): FormShape {
  return {
    name: character.name,
    role: character.role ?? 'Supporting character',
    ageRange: character.ageRange,
    personality: character.personality,
    strengths: character.strengths ?? '',
    weaknesses: character.weaknesses ?? '',
    goals: character.goals ?? '',
    specialAbilities: character.specialAbilities ?? '',
    face: character.face,
    hair: character.hair,
    clothing: character.clothing,
    body: character.body,
    distinctiveFeatures: character.distinctiveFeatures,
    colorPalette: character.colorPalette,
    facialExpressions: character.facialExpressions ?? '',
    relationships: character.relationships ?? '',
    continuityRules: character.continuityRules ?? '',
  };
}

function toCharacter(id: string, form: FormShape): Character {
  const canonical = [
    form.face,
    form.hair,
    form.clothing,
    form.body,
    form.distinctiveFeatures,
  ]
    .filter(Boolean)
    .join('. ');
  return {
    id,
    name: form.name.trim() || 'Unnamed character',
    role: form.role,
    ageRange: form.ageRange || 'Unspecified',
    personality: form.personality,
    strengths: form.strengths,
    weaknesses: form.weaknesses,
    goals: form.goals,
    specialAbilities: form.specialAbilities,
    face: form.face,
    hair: form.hair,
    clothing: form.clothing,
    body: form.body,
    distinctiveFeatures: form.distinctiveFeatures,
    colorPalette: form.colorPalette,
    facialExpressions: form.facialExpressions,
    relationships: form.relationships,
    continuityRules: form.continuityRules,
    canonicalDescription: canonical || form.personality || form.name,
    manualCreated: true,
    portraitKey: undefined,
  };
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  textarea,
  rows = 2,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  textarea?: boolean;
  rows?: number;
}) {
  const shared =
    'w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-ink placeholder:text-ink-muted/50 focus:border-primary/50 focus:outline-none';
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold text-ink-muted">{label}</span>
      {textarea ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={rows}
          placeholder={placeholder}
          className={shared}
        />
      ) : (
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={shared}
        />
      )}
    </label>
  );
}

function PortraitImage({ characterId }: { characterId: string }) {
  const sessionId = useStoryStore((s) => s.sessionId);
  const [url, setUrl] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  if (!loaded) {
    setLoaded(true);
    void (async () => {
      const blob = await getImageBlob(sessionId, `portrait-${characterId}`);
      if (blob) setUrl(URL.createObjectURL(blob));
    })();
  }

  return url ? (
    <img src={url} alt="Character portrait" className="h-full w-full object-cover" />
  ) : (
    <div className="flex h-full w-full items-center justify-center bg-white/5 text-ink-muted/40">
      <UserPlus size={22} />
    </div>
  );
}

export function CharacterLabPanel() {
  const project = useStoryStore((s) => s.project);
  const sessionId = useStoryStore((s) => s.sessionId);
  const addManualCharacter = useStoryStore((s) => s.addManualCharacter);
  const updateCharacter = useStoryStore((s) => s.updateCharacter);
  const removeCharacter = useStoryStore((s) => s.removeCharacter);
  const duplicateCharacter = useStoryStore((s) => s.duplicateCharacter);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormShape>(EMPTY_FORM);
  const [creating, setCreating] = useState(false);
  const [portraitBusy, setPortraitBusy] = useState<string | null>(null);
  const [portraitError, setPortraitError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const characters = project?.characterBible ?? [];
  const set = (patch: Partial<FormShape>) => setForm((f) => ({ ...f, ...patch }));

  const startCreate = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setCreating(true);
  };

  const startEdit = (character: Character) => {
    setForm(toForm(character));
    setEditingId(character.id);
    setCreating(true);
  };

  const save = () => {
    if (!form.name.trim()) return;
    if (editingId) {
      const existing = characters.find((c) => c.id === editingId);
      if (existing) updateCharacter({ ...toCharacter(editingId, form), portraitKey: existing.portraitKey });
    } else {
      const id = makeSafeId('character');
      addManualCharacter(toCharacter(id, form));
    }
    setCreating(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const generatePortrait = async (character: Character) => {
    setPortraitBusy(character.id);
    setPortraitError(null);
    try {
      const portraitPrompt = `Character portrait of ${character.name}. ${character.canonicalDescription}. Personality: ${character.personality}. Color palette: ${character.colorPalette}. Centered portrait composition, clean background, expressive and friendly, consistent character design for an animated film.`;
      const result = await generateImage(portraitPrompt, `portrait-${character.id}`, project?.visualStyle ?? '');
      await saveImageBlob(sessionId, `portrait-${character.id}`, result.blob);
      updateCharacter({ ...character, portraitKey: `portrait-${character.id}` });
      window.dispatchEvent(new CustomEvent('cinemora-image-saved', { detail: `portrait-${character.id}` }));
    } catch (err) {
      setPortraitError(
        err instanceof ApiFailure
          ? err.message
          : 'Could not generate the portrait. Please try again.',
      );
    } finally {
      setPortraitBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold">Character Creation Lab</h3>
          <p className="text-xs text-ink-muted">
            Build your cast before storyboarding. Portraits are only generated when you ask.
          </p>
        </div>
        {!creating && (
          <PrimaryButton onClick={startCreate} className="px-4 py-2 text-xs">
            <UserPlus size={14} /> New Character
          </PrimaryButton>
        )}
      </div>

      {creating && (
        <GlassPanel strong className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h4 className="font-bold">{editingId ? 'Edit character' : 'New character'}</h4>
            <button
              onClick={() => { setCreating(false); setEditingId(null); }}
              className="rounded-lg p-2 text-ink-muted hover:bg-white/10 hover:text-ink"
              aria-label="Cancel character editing"
            >
              <X size={16} />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Character name *" value={form.name} onChange={(v) => set({ name: v })} placeholder="e.g. Asha" />
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-ink-muted">Role</span>
              <select
                value={form.role}
                onChange={(e) => set({ role: e.target.value as CharacterRole })}
                className="rounded-xl border border-white/10 bg-surface px-3 py-2 text-sm text-ink"
              >
                {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </label>
            <Field label="Age range or type" value={form.ageRange} onChange={(v) => set({ ageRange: v })} placeholder="e.g. 12 years old, or a young dragon" />
            <Field label="Personality" value={form.personality} onChange={(v) => set({ personality: v })} placeholder="Brave, curious, a little stubborn" />
            <Field label="Strengths" value={form.strengths} onChange={(v) => set({ strengths: v })} placeholder="Great at solving puzzles" />
            <Field label="Weaknesses" value={form.weaknesses} onChange={(v) => set({ weaknesses: v })} placeholder="Afraid of the dark" />
            <Field label="Goals and motivation" value={form.goals} onChange={(v) => set({ goals: v })} textarea />
            <Field label="Special abilities" value={form.specialAbilities} onChange={(v) => set({ specialAbilities: v })} placeholder="Can talk to animals" />
            <Field label="Face" value={form.face} onChange={(v) => set({ face: v })} placeholder="Round face, bright green eyes" />
            <Field label="Hair / fur" value={form.hair} onChange={(v) => set({ hair: v })} placeholder="Curly black hair" />
            <Field label="Clothing and accessories" value={form.clothing} onChange={(v) => set({ clothing: v })} placeholder="Yellow raincoat, red scarf" />
            <Field label="Body / build" value={form.body} onChange={(v) => set({ body: v })} placeholder="Small and quick" />
            <Field label="Distinctive visual details" value={form.distinctiveFeatures} onChange={(v) => set({ distinctiveFeatures: v })} placeholder="A small scar on one wing" />
            <Field label="Colour palette" value={form.colorPalette} onChange={(v) => set({ colorPalette: v })} placeholder="Teal, gold, warm brown" />
            <Field label="Facial expressions" value={form.facialExpressions} onChange={(v) => set({ facialExpressions: v })} placeholder="Big grin when excited" />
            <Field label="Relationships" value={form.relationships} onChange={(v) => set({ relationships: v })} placeholder="Best friend of Bolt" />
            <div className="sm:col-span-2">
              <Field label="Continuity rules (keep them consistent in every scene)" value={form.continuityRules} onChange={(v) => set({ continuityRules: v })} textarea rows={2} placeholder="Always wears the red scarf; eyes glow teal when using powers." />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <PrimaryButton variant="ghost" onClick={() => { setCreating(false); setEditingId(null); }}>
              Cancel
            </PrimaryButton>
            <PrimaryButton onClick={save} disabled={!form.name.trim()}>
              <Save size={15} /> {editingId ? 'Save Changes' : 'Add to Character Bible'}
            </PrimaryButton>
          </div>
        </GlassPanel>
      )}

      {portraitError && (
        <p className="rounded-xl border border-amber-400/20 bg-amber-400/10 px-4 py-2 text-xs text-amber-200">
          {portraitError}
        </p>
      )}

      {characters.length === 0 && !creating && (
        <p className="rounded-xl bg-white/5 px-4 py-6 text-center text-sm text-ink-muted">
          No characters yet. Add your first character, or generate a storyboard and the AI will
          draft the cast for you to refine here.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {characters.map((character) => (
          <GlassPanel key={character.id} className="flex flex-col overflow-hidden">
            <div className="relative aspect-[4/3] w-full bg-white/5">
              <PortraitImage characterId={character.id} />
              <span className={`absolute left-2 top-2 rounded-md px-2 py-0.5 text-[10px] font-bold ${ROLE_BADGE[character.role ?? 'Supporting character']}`}>
                {character.role ?? 'Character'}
              </span>
            </div>
            <div className="flex flex-1 flex-col gap-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-bold text-ink">{character.name}</h4>
                <span className="text-[10px] text-ink-muted">{character.ageRange}</span>
              </div>
              {character.personality && (
                <p className="text-xs leading-relaxed text-ink-muted">{character.personality}</p>
              )}
              {character.canonicalDescription && (
                <p className="text-[11px] leading-relaxed text-ink-muted/70">{character.canonicalDescription}</p>
              )}
              <div className="mt-auto flex flex-wrap gap-1.5 pt-2">
                <button
                  onClick={() => startEdit(character)}
                  className="rounded-lg bg-white/5 px-2.5 py-1.5 text-xs text-ink hover:bg-white/10"
                >
                  Edit
                </button>
                <button
                  onClick={() => duplicateCharacter(character.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs text-ink hover:bg-white/10"
                >
                  <Copy size={11} /> Duplicate
                </button>
                <button
                  onClick={() => void generatePortrait(character)}
                  disabled={portraitBusy !== null}
                  className="inline-flex items-center gap-1 rounded-lg bg-primary/15 px-2.5 py-1.5 text-xs font-medium text-primary-bright hover:bg-primary/25 disabled:opacity-40"
                >
                  {portraitBusy === character.id ? <Loader2 size={11} className="animate-spin" /> : <ImagePlus size={11} />}
                  Portrait
                </button>
                <button
                  onClick={() => setConfirmDelete(character.id)}
                  className="ml-auto rounded-lg bg-red-500/10 p-1.5 text-red-300 hover:bg-red-500/20"
                  aria-label={`Remove ${character.name}`}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          </GlassPanel>
        ))}
      </div>

      <ConfirmDialog
        open={confirmDelete !== null}
        title="Remove this character?"
        message="The character and their details are removed from this session's Character Bible. Any scenes keep their text."
        confirmLabel="Remove"
        destructive
        onConfirm={() => {
          if (confirmDelete) removeCharacter(confirmDelete);
          setConfirmDelete(null);
        }}
        onCancel={() => setConfirmDelete(null)}
      />

      {characters.length > 0 && !creating && (
        <p className="flex items-center gap-1.5 text-[11px] text-ink-muted">
          <Wand2 size={11} /> Character details here are reused when generating scene illustrations,
          so your cast stays visually consistent.
        </p>
      )}
    </div>
  );
}
