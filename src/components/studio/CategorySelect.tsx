'use client';

import Link from 'next/link';
import { groupCategories, OTHER, type Category } from '@/lib/categories';
import { Pick } from './form';

/** Category of an album, grouped, with a link to add new ones. */
export function CategorySelect({ id, value, categories, onChange }: { id: string; value: string; categories: Category[]; onChange: (v: string) => void }) {
  return (
    <Pick
      id={id}
      label="Category"
      value={value}
      onChange={onChange}
      hint={
        <>
          Missing one? <Link href="/studio/categories">Add a category</Link>
        </>
      }
    >
      {groupCategories(categories).map((g) => (
        <optgroup key={g.id} label={g.en}>
          {g.items.map((c) => (
            <option key={c.id} value={c.id}>
              {c.en.trim() || c.es}
            </option>
          ))}
        </optgroup>
      ))}
      <option value={OTHER.id}>Other</option>
    </Pick>
  );
}
