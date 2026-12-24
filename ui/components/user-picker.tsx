'use client';

import { useId, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useDebouncedValue } from '@/ui/hooks/use-debounced-value';
import { api } from '@/ui/lib/api';

export interface UserOption {
  id: string;
  name: string;
  email: string;
}

interface UserPickerProps {
  label: string;
  placeholder?: string;
  onSelect: (user: UserOption) => void;
  /** Users that are already chosen or can't be. */
  excludeIds?: ReadonlySet<string>;
}

const NO_USERS: ReadonlySet<string> = new Set();

/** Searches verified users by name or email and reports the one picked. */
export function UserPicker({
  label,
  placeholder = 'חיפוש לפי שם או אימייל',
  onSelect,
  excludeIds = NO_USERS,
}: UserPickerProps) {
  const listId = useId();
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const term = useDebouncedValue(search.trim());

  const { data = [], isFetching } = useQuery({
    queryKey: ['users', 'verified', term],
    queryFn: ({ signal }) =>
      api<UserOption[]>(
        `/api/users?${new URLSearchParams({ status: 'VerifiedUser', search: term })}`,
        { signal },
      ),
    enabled: open,
    placeholderData: keepPreviousData,
  });
  /** The list still belongs to what was typed before. */
  const isOutdated = isFetching || search.trim() !== term;
  const options = data.filter((user) => !excludeIds.has(user.id));

  function select(user: UserOption) {
    onSelect(user);
    setSearch('');
    setOpen(false);
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'Escape') setOpen(false);
    if (!open || options.length === 0) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActiveIndex((index) => (index + step + options.length) % options.length);
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const active = options[activeIndex];
      if (active && !isOutdated) select(active);
    }
  }

  return (
    <div className="relative">
      <label>
        <span className="field-label">{label}</span>
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={
            open && options[activeIndex] ? `${listId}-${options[activeIndex].id}` : undefined
          }
          autoComplete="off"
          className="field"
          placeholder={placeholder}
          value={search}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={handleKeyDown}
          onChange={(event) => {
            setSearch(event.target.value);
            setActiveIndex(0);
            setOpen(true);
          }}
        />
      </label>
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="card absolute z-30 mt-1 max-h-60 w-full overflow-y-auto py-1 shadow-lg"
          // Keeps the input focused, so its blur doesn't close the list before the click.
          onMouseDown={(event) => event.preventDefault()}
        >
          {options.map((user, index) => (
            <li
              key={user.id}
              id={`${listId}-${user.id}`}
              role="option"
              aria-selected={index === activeIndex}
              className="cursor-pointer px-3 py-2 text-sm hover:bg-gray-100 aria-selected:bg-blue-50"
              onClick={() => select(user)}
            >
              <span className="font-medium">{user.name}</span>{' '}
              <span className="text-gray-600" dir="ltr">
                {user.email}
              </span>
            </li>
          ))}
          {options.length === 0 && (
            <li className="px-3 py-2 text-sm text-gray-600">
              {isOutdated ? 'מחפש…' : 'לא נמצאו משתמשים'}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
