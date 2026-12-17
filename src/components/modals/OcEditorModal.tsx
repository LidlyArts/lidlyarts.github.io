import { useEffect, useRef, useState } from 'react';
import { OC_GENDER_OPTIONS, OC_PRONOUN_OPTIONS } from '../../data/constants';
import { useDialog } from '../../context/DialogContext';
import { useSiteData } from '../../context/SiteDataContext';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { sanitizeMediaUrl } from '../../lib/sanitize';
import { isValidImageFile, resizeFileToStorageUrl } from '../../lib/storage';
import type { OcCharacter, OcCustomField } from '../../types';

interface StagedImage {
  previewUrl: string;
  file?: File;
  remoteUrl?: string;
}

interface OcEditorModalProps {
  isOpen: boolean;
  editingOc: OcCharacter | null;
  onClose: () => void;
}

export function OcEditorModal({ isOpen, editingOc, onClose }: OcEditorModalProps) {
  const { showAlert, showConfirm } = useDialog();
  const { saveOc, deleteOc } = useSiteData();
  const overlayRef = useRef<HTMLDivElement>(null);

  const [name, setName] = useState('');
  const [nickname, setNickname] = useState('');
  const [birthday, setBirthday] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [pronouns, setPronouns] = useState('');
  const [species, setSpecies] = useState('');
  const [occupation, setOccupation] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [eyeColor, setEyeColor] = useState('');
  const [hairColor, setHairColor] = useState('');

  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [personality, setPersonality] = useState('');
  const [likes, setLikes] = useState('');
  const [dislikes, setDislikes] = useState('');
  const [abilities, setAbilities] = useState('');
  const [relationships, setRelationships] = useState('');
  const [backstory, setBackstory] = useState('');
  const [trivia, setTrivia] = useState('');

  const [customFields, setCustomFields] = useState<OcCustomField[]>([]);
  const [dialogue, setDialogue] = useState<string[]>([]);
  const [talkEnabled, setTalkEnabled] = useState(true);
  const [talkAvatar, setTalkAvatar] = useState<string | null>(null);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [bgColor, setBgColor] = useState<string | null>(null);
  const [stagedImages, setStagedImages] = useState<StagedImage[]>([]);
  const [saving, setSaving] = useState(false);

  const avatarBlobRef = useRef<string | null>(null);
  const stagedImagesRef = useRef<StagedImage[]>([]);

  useEffect(() => {
    stagedImagesRef.current = stagedImages;
  }, [stagedImages]);

  const revokeAllBlobs = () => {
    if (avatarBlobRef.current) {
      URL.revokeObjectURL(avatarBlobRef.current);
      avatarBlobRef.current = null;
    }
    stagedImagesRef.current.forEach((img) => {
      if (img.file && img.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(img.previewUrl);
      }
    });
  };

  useBodyScrollLock(isOpen);
  useFocusTrap(overlayRef, isOpen, onClose);

  useEffect(() => {
    return () => {
      revokeAllBlobs();
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      revokeAllBlobs();
      setPendingAvatarFile(null);

      if (editingOc) {
        setName(editingOc.name || '');
        setNickname(editingOc.nickname || '');
        setBirthday(editingOc.birthday || '');
        setAge(editingOc.age || '');
        setGender(editingOc.gender || '');
        setPronouns(editingOc.pronouns || '');
        setSpecies(editingOc.species || '');
        setOccupation(editingOc.occupation || '');
        setHeight(editingOc.height || '');
        setWeight(editingOc.weight || '');
        setEyeColor(editingOc.eye_color || '');
        setHairColor(editingOc.hair_color || '');
        setTags((editingOc.tags || []).slice());
        setPersonality(editingOc.personality || '');
        setLikes(editingOc.likes || '');
        setDislikes(editingOc.dislikes || '');
        setAbilities(editingOc.abilities || '');
        setRelationships(editingOc.relationships || '');
        setBackstory(editingOc.backstory || '');
        setTrivia(editingOc.trivia || '');
        setCustomFields((editingOc.custom_fields || []).map((f) => ({ ...f })));
        setDialogue((editingOc.dialogue || []).slice());
        setTalkEnabled(editingOc.talk_enabled !== false);
        setTalkAvatar(editingOc.talk_avatar || null);
        setBgColor(editingOc.background_color || null);
        setStagedImages((editingOc.images || []).map((url) => ({ previewUrl: url, remoteUrl: url })));
      } else {
        setName('');
        setNickname('');
        setBirthday('');
        setAge('');
        setGender('');
        setPronouns('');
        setSpecies('');
        setOccupation('');
        setHeight('');
        setWeight('');
        setEyeColor('');
        setHairColor('');
        setTags([]);
        setPersonality('');
        setLikes('');
        setDislikes('');
        setAbilities('');
        setRelationships('');
        setBackstory('');
        setTrivia('');
        setCustomFields([]);
        setDialogue([]);
        setTalkEnabled(true);
        setTalkAvatar(null);
        setBgColor(null);
        setStagedImages([]);
      }
      setTagInput('');
      setSaving(false);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, editingOc]);

  const addTag = () => {
    const val = tagInput.trim();
    if (val && !tags.includes(val)) {
      setTags((prev) => [...prev, val]);
    }
    setTagInput('');
  };

  const handleAvatarSelect = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (!isValidImageFile(file)) {
      await showAlert('Please choose a valid PNG, JPG, WebP, or GIF image (max 25MB).');
      return;
    }
    if (avatarBlobRef.current) URL.revokeObjectURL(avatarBlobRef.current);
    const preview = URL.createObjectURL(file);
    avatarBlobRef.current = preview;
    setPendingAvatarFile(file);
    setTalkAvatar(preview);
  };

  const handleImagesSelect = (files: FileList | null) => {
    if (!files?.length) return;
    const additions: StagedImage[] = [];
    for (const file of Array.from(files)) {
      if (!isValidImageFile(file)) continue;
      additions.push({ previewUrl: URL.createObjectURL(file), file });
    }
    if (additions.length) {
      setStagedImages((prev) => [...prev, ...additions]);
    }
  };

  const removeStagedImage = (idx: number) => {
    setStagedImages((prev) => {
      const target = prev[idx];
      if (target?.file && target.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((_, i) => i !== idx);
    });
  };

  const moveStagedImage = (idx: number, delta: -1 | 1) => {
    setStagedImages((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = prev.slice();
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleSave = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      await showAlert('Give this OC a name before saving.');
      return;
    }
    setSaving(true);

    let finalAvatar = talkAvatar;
    if (pendingAvatarFile) {
      finalAvatar = await resizeFileToStorageUrl(pendingAvatarFile, 300, 'oc');
    }

    const uploadedImages: string[] = [];
    for (const item of stagedImages) {
      if (item.file) {
        const url = await resizeFileToStorageUrl(item.file, 900, 'oc');
        if (url) uploadedImages.push(url);
      } else if (item.remoteUrl) {
        uploadedImages.push(item.remoteUrl);
      }
    }

    const ok = await saveOc(
      {
        name: trimmedName,
        nickname: nickname.trim(),
        birthday: birthday.trim(),
        age: age.trim(),
        gender: gender.trim(),
        pronouns: pronouns.trim(),
        species: species.trim(),
        occupation: occupation.trim(),
        height: height.trim(),
        weight: weight.trim(),
        eye_color: eyeColor.trim(),
        hair_color: hairColor.trim(),
        personality: personality.trim(),
        likes: likes.trim(),
        dislikes: dislikes.trim(),
        abilities: abilities.trim(),
        relationships: relationships.trim(),
        backstory: backstory.trim(),
        trivia: trivia.trim(),
        custom_fields: customFields.filter((f) => f.label.trim()),
        dialogue: dialogue.filter((l) => l.trim()),
        images: uploadedImages,
        tags: tags.slice(),
        talk_enabled: talkEnabled,
        talk_avatar: finalAvatar,
        background_color: bgColor,
      },
      editingOc ? editingOc.id : null
    );
    setSaving(false);
    if (!ok) {
      await showAlert('Saving failed — check the console for details.');
      return;
    }
    revokeAllBlobs();
    onClose();
  };

  const handleDelete = async () => {
    if (!editingOc) return;
    if (!(await showConfirm('Delete this OC?'))) return;
    const ok = await deleteOc(editingOc.id);
    if (!ok) {
      await showAlert('Delete failed — check the console for details.');
      return;
    }
    revokeAllBlobs();
    onClose();
  };

  const safeAvatar = sanitizeMediaUrl(talkAvatar, { allowDataImage: true, allowBlob: true });

  return (
    <div
      ref={overlayRef}
      className={`oc-editor-overlay${isOpen ? ' open' : ''}`}
      id="ocEditorOverlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ocEditorTitle"
      tabIndex={-1}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="oc-editor-card">
        <button
          type="button"
          className="art-modal-close"
          id="ocEditorClose"
          aria-label="Close"
          onClick={onClose}
        >
          &times;
        </button>
        <h2 className="oc-editor-title" id="ocEditorTitle">
          {editingOc ? `Edit ${editingOc.name || 'OC'}` : 'Add new OC'}
        </h2>

        <p className="field-label" id="ocBasicsLabel">
          basics
        </p>
        <div className="oc-field-grid" role="group" aria-labelledby="ocBasicsLabel">
          <input type="text" id="ocName" placeholder="Name *" aria-label="Name (required)" value={name} onChange={(e) => setName(e.target.value)} />
          <input type="text" id="ocNickname" placeholder="Nickname" aria-label="Nickname" value={nickname} onChange={(e) => setNickname(e.target.value)} />
          <input type="text" id="ocBirthday" placeholder="Birthday" aria-label="Birthday" value={birthday} onChange={(e) => setBirthday(e.target.value)} />
          <input type="text" id="ocAge" placeholder="Age" aria-label="Age" value={age} onChange={(e) => setAge(e.target.value)} />
          <input type="text" id="ocGender" list="ocGenderOptions" placeholder="Gender" aria-label="Gender" value={gender} onChange={(e) => setGender(e.target.value)} />
          <input type="text" id="ocPronouns" list="ocPronounOptions" placeholder="Pronouns" aria-label="Pronouns" value={pronouns} onChange={(e) => setPronouns(e.target.value)} />
          <input type="text" id="ocSpecies" placeholder="Species" aria-label="Species" value={species} onChange={(e) => setSpecies(e.target.value)} />
          <input type="text" id="ocOccupation" placeholder="Occupation" aria-label="Occupation" value={occupation} onChange={(e) => setOccupation(e.target.value)} />
          <input type="text" id="ocHeight" placeholder="Height" aria-label="Height" value={height} onChange={(e) => setHeight(e.target.value)} />
          <input type="text" id="ocWeight" placeholder="Weight" aria-label="Weight" value={weight} onChange={(e) => setWeight(e.target.value)} />
          <input type="text" id="ocEyeColor" placeholder="Eye color" aria-label="Eye color" value={eyeColor} onChange={(e) => setEyeColor(e.target.value)} />
          <input type="text" id="ocHairColor" placeholder="Hair color" aria-label="Hair color" value={hairColor} onChange={(e) => setHairColor(e.target.value)} />
        </div>
        <datalist id="ocGenderOptions">
          {OC_GENDER_OPTIONS.map((g) => (
            <option key={g} value={g} />
          ))}
        </datalist>
        <datalist id="ocPronounOptions">
          {OC_PRONOUN_OPTIONS.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>

        <label className="field-label" htmlFor="ocTagInput" style={{ marginTop: 18 }}>
          tags
        </label>
        <div className="archive-tag-input-row">
          <input
            type="text"
            id="ocTagInput"
            placeholder="Type a tag, press Enter"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addTag();
              }
            }}
          />
          <button type="button" className="btn btn-ghost" id="ocTagAddBtn" onClick={addTag}>
            Add
          </button>
        </div>
        <div className="tag-chip-row" id="ocTagChips">
          {tags.map((tag, i) => (
            <button
              key={tag}
              type="button"
              className="tag-chip selected"
              onClick={() => setTags((prev) => prev.filter((_, idx) => idx !== i))}
            >
              {tag} &times;
            </button>
          ))}
        </div>

        <label className="field-label" htmlFor="ocPersonality" style={{ marginTop: 18 }}>
          personality
        </label>
        <textarea id="ocPersonality" rows={3} placeholder="What are they like?" value={personality} onChange={(e) => setPersonality(e.target.value)} />

        <label className="field-label" htmlFor="ocLikes">likes</label>
        <textarea id="ocLikes" rows={2} value={likes} onChange={(e) => setLikes(e.target.value)} />

        <label className="field-label" htmlFor="ocDislikes">dislikes</label>
        <textarea id="ocDislikes" rows={2} value={dislikes} onChange={(e) => setDislikes(e.target.value)} />

        <label className="field-label" htmlFor="ocAbilities">abilities</label>
        <textarea id="ocAbilities" rows={2} value={abilities} onChange={(e) => setAbilities(e.target.value)} />

        <label className="field-label" htmlFor="ocRelationships">relationships</label>
        <textarea id="ocRelationships" rows={2} value={relationships} onChange={(e) => setRelationships(e.target.value)} />

        <label className="field-label" htmlFor="ocBackstory">backstory</label>
        <textarea id="ocBackstory" rows={4} value={backstory} onChange={(e) => setBackstory(e.target.value)} />

        <label className="field-label" htmlFor="ocTrivia">trivia</label>
        <textarea id="ocTrivia" rows={3} value={trivia} onChange={(e) => setTrivia(e.target.value)} />

        <p className="field-label" id="ocCustomFieldsLabel" style={{ marginTop: 18 }}>
          custom fields
        </p>
        <div id="ocCustomFieldRows" role="group" aria-labelledby="ocCustomFieldsLabel">
          {customFields.map((f, i) => (
            <div key={i} className="oc-custom-field-row">
              <input
                type="text"
                placeholder="Field name"
                value={f.label}
                onChange={(e) =>
                  setCustomFields((prev) =>
                    prev.map((row, idx) => (idx === i ? { ...row, label: e.target.value } : row))
                  )
                }
              />
              <input
                type="text"
                placeholder="Value"
                value={f.value}
                onChange={(e) =>
                  setCustomFields((prev) =>
                    prev.map((row, idx) => (idx === i ? { ...row, value: e.target.value } : row))
                  )
                }
              />
              <button
                type="button"
                className="oc-row-remove"
                aria-label="Remove field"
                onClick={() => setCustomFields((prev) => prev.filter((_, idx) => idx !== i))}
              >
                &times;
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-ghost"
          id="addOcCustomFieldBtn"
          onClick={() => setCustomFields((prev) => [...prev, { label: '', value: '' }])}
        >
          + Add custom field
        </button>

        <p className="field-label" id="ocDialogueLabel" style={{ marginTop: 18 }}>
          dialogue (for &quot;Talk to this OC&quot;)
        </p>
        <div id="ocDialogueRows" role="group" aria-labelledby="ocDialogueLabel">
          {dialogue.map((line, i) => (
            <div key={i} className="oc-dialogue-row">
              <input
                type="text"
                placeholder="Something this OC says..."
                value={line}
                onChange={(e) =>
                  setDialogue((prev) =>
                    prev.map((row, idx) => (idx === i ? e.target.value : row))
                  )
                }
              />
              <button
                type="button"
                className="oc-row-remove"
                aria-label="Remove line"
                onClick={() => setDialogue((prev) => prev.filter((_, idx) => idx !== i))}
              >
                &times;
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-ghost"
          id="addOcDialogueBtn"
          onClick={() => setDialogue((prev) => [...prev, ''])}
        >
          + Add line
        </button>

        <label className="pin-checkbox" style={{ marginTop: 14 }}>
          <input
            type="checkbox"
            id="ocTalkEnabled"
            checked={talkEnabled}
            onChange={(e) => setTalkEnabled(e.target.checked)}
          />{' '}
          Show the &quot;Talk to this OC&quot; button
        </label>

        <label className="field-label" htmlFor="ocTalkAvatarInput" style={{ marginTop: 14 }}>
          custom character to speak the dialogue (optional, defaults to the built-in mascot)
        </label>
        <input
          type="file"
          id="ocTalkAvatarInput"
          accept="image/*"
          onChange={(e) => {
            handleAvatarSelect(e.target.files);
            e.target.value = '';
          }}
        />
        {safeAvatar && (
          <div id="ocTalkAvatarPreviewWrap" style={{ display: 'block' }}>
            <img id="ocTalkAvatarPreview" className="blog-image-preview" src={safeAvatar} alt="Preview" />
            <button
              type="button"
              className="btn btn-ghost"
              id="removeOcTalkAvatar"
              onClick={() => {
                if (avatarBlobRef.current) {
                  URL.revokeObjectURL(avatarBlobRef.current);
                  avatarBlobRef.current = null;
                }
                setPendingAvatarFile(null);
                setTalkAvatar(null);
              }}
            >
              Remove custom character
            </button>
          </div>
        )}

        <label className="field-label" htmlFor="ocBackgroundColor" style={{ marginTop: 18 }}>
          card background color (optional)
        </label>
        <div className="oc-bg-color-row">
          <input
            type="color"
            id="ocBackgroundColor"
            value={bgColor || '#faf6ec'}
            onChange={(e) => setBgColor(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-ghost"
            id="ocBackgroundColorReset"
            onClick={() => setBgColor(null)}
          >
            Reset to default
          </button>
        </div>

        <label className="field-label" htmlFor="ocImageInput" style={{ marginTop: 18 }}>
          images
        </label>
        <input
          type="file"
          id="ocImageInput"
          accept="image/*"
          multiple
          onChange={(e) => {
            handleImagesSelect(e.target.files);
            e.target.value = '';
          }}
        />
        <div className="blog-image-preview-grid" id="ocImagePreviewGrid">
          {stagedImages.map((item, i) => {
            const safe = sanitizeMediaUrl(item.previewUrl, { allowDataImage: true, allowBlob: true });
            if (!safe) return null;
            return (
              <div key={`${item.previewUrl}-${i}`} className="blog-image-preview-item">
                <img src={safe} alt="" />
                {stagedImages.length > 1 && (
                  <div className="preview-reorder-btns">
                    <button
                      type="button"
                      aria-label="Move image left"
                      disabled={i === 0}
                      onClick={() => moveStagedImage(i, -1)}
                    >
                      &larr;
                    </button>
                    <button
                      type="button"
                      aria-label="Move image right"
                      disabled={i === stagedImages.length - 1}
                      onClick={() => moveStagedImage(i, 1)}
                    >
                      &rarr;
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  className="blog-image-preview-remove"
                  aria-label="Remove image"
                  onClick={() => removeStagedImage(i)}
                >
                  &times;
                </button>
              </div>
            );
          })}
        </div>

        <div className="oc-editor-actions">
          <button
            type="button"
            className="btn btn-primary"
            id="saveOcBtn"
            disabled={saving}
            onClick={handleSave}
          >
            {saving ? 'Saving...' : editingOc ? 'Save changes' : 'Add OC'}
          </button>
          {editingOc && (
            <>
              <button
                type="button"
                className="btn btn-ghost"
                id="cancelOcEditBtn"
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                id="deleteOcBtn"
                style={{ marginLeft: 'auto' }}
                onClick={handleDelete}
              >
                Delete this OC
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
