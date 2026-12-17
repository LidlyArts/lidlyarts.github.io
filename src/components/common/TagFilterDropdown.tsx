import { useEffect, useRef, useState } from 'react';

interface TagFilterDropdownProps {
  availableTags: string[];
  selectedTags: string[];
  onChange: (next: string[]) => void;
}

export function TagFilterDropdown({
  availableTags,
  selectedTags,
  onChange,
}: TagFilterDropdownProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  const toggleTag = (tag: string, checked: boolean) => {
    if (checked && !selectedTags.includes(tag)) {
      onChange([...selectedTags, tag]);
    } else if (!checked) {
      onChange(selectedTags.filter((t) => t !== tag));
    }
  };

  return (
    <div className="archive-filter-dropdown" ref={wrapRef}>
      <button
        type="button"
        className="blog-filter-select archive-filter-toggle"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
      >
        {(selectedTags.length ? selectedTags.join(', ') : 'All tags') + ' \u25BE'}
      </button>
      <div
        className="archive-filter-panel"
        style={{ display: open ? 'block' : 'none' }}
      >
        <button
          type="button"
          className="archive-filter-clear"
          onClick={() => onChange([])}
        >
          Clear all
        </button>
        {availableTags.length === 0 ? (
          <p className="archive-filter-empty">No tags yet</p>
        ) : (
          availableTags.map((tag) => (
            <label key={tag} className="archive-filter-option">
              <input
                type="checkbox"
                value={tag}
                checked={selectedTags.includes(tag)}
                onChange={(e) => toggleTag(tag, e.target.checked)}
              />{' '}
              {tag}
            </label>
          ))
        )}
      </div>
    </div>
  );
}
