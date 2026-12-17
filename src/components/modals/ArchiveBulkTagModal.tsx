import { useRef, useState } from 'react';
import { useDialog } from '../../context/DialogContext';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useFocusTrap } from '../../hooks/useFocusTrap';

interface ArchiveBulkTagModalProps {
  isOpen: boolean;
  nounPlural: string;
  selectedCount: number;
  existingTags: string[];
  onClose: () => void;
  onApply: (addTags: string[], removeTags: string[], setProgress: (label: string) => void) => Promise<void>;
}

export function ArchiveBulkTagModal({
  isOpen,
  nounPlural,
  selectedCount,
  existingTags,
  onClose,
  onApply,
}: ArchiveBulkTagModalProps) {
  const { showAlert } = useDialog();
  const [addInput, setAddInput] = useState('');
  const [addList, setAddList] = useState<string[]>([]);
  const [removeList, setRemoveList] = useState<string[]>([]);
  const [progressLabel, setProgressLabel] = useState<string | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  const resetForm = () => {
    setAddInput('');
    setAddList([]);
    setRemoveList([]);
    setProgressLabel(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  useBodyScrollLock(isOpen);
  useFocusTrap(overlayRef, isOpen, handleClose);

  const handleAddTag = () => {
    const val = addInput.trim();
    if (val && !addList.includes(val)) {
      setAddList((prev) => [...prev, val]);
    }
    setAddInput('');
  };

  const toggleRemoveTag = (tag: string) => {
    setRemoveList((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = async () => {
    if (!addList.length && !removeList.length) {
      await showAlert('Add or remove at least one tag first.');
      return;
    }
    await onApply(addList, removeList, (lbl) => setProgressLabel(lbl));
    setProgressLabel(null);
  };

  return (
    <div
      ref={overlayRef}
      className={`oc-editor-overlay${isOpen ? ' open' : ''}`}
      role="dialog"
      aria-modal="true"
      tabIndex={-1}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="oc-editor-card">
        <button
          type="button"
          className="art-modal-close"
          aria-label="Close"
          onClick={handleClose}
        >
          &times;
        </button>
        <h2 className="oc-editor-title">
          Edit tags for {selectedCount} {nounPlural}
        </h2>

        <label className="field-label" htmlFor="bulkTagAddInput">
          add these tags to all selected
        </label>
        <div className="archive-tag-input-row">
          <input
            type="text"
            id="bulkTagAddInput"
            placeholder="Type a tag, press Enter"
            value={addInput}
            onChange={(e) => setAddInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddTag();
              }
            }}
          />
          <button type="button" className="btn btn-ghost" onClick={handleAddTag}>
            Add
          </button>
        </div>
        <div className="tag-chip-row">
          {addList.map((tag) => (
            <button
              key={tag}
              type="button"
              className="tag-chip selected"
              onClick={() => setAddList((prev) => prev.filter((t) => t !== tag))}
            >
              {tag} &times;
            </button>
          ))}
        </div>

        <p className="field-label" style={{ marginTop: 18 }}>
          remove these tags from all selected
        </p>
        <div className="tag-chip-row" role="group">
          {existingTags.map((tag) => {
            const marked = removeList.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                className={marked ? 'tag-chip tag-chip-marked-remove' : 'tag-chip'}
                onClick={() => toggleRemoveTag(tag)}
              >
                {tag}
              </button>
            );
          })}
        </div>
        {existingTags.length === 0 && (
          <p className="archive-filter-empty">
            None of the selected {nounPlural} have any tags yet.
          </p>
        )}

        <div className="oc-editor-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={progressLabel !== null}
            onClick={handleSubmit}
          >
            {progressLabel || 'Apply'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
