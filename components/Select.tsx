'use client';

import { Children, isValidElement, type ReactNode } from 'react';
import Dropdown, { type DropdownOption } from './Dropdown';

/** Plain text of an <option>'s children ("ঢাকা (১২)" from {name} ({n})). */
function textOf(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

function collect(children: ReactNode, group?: string, out: DropdownOption[] = []): DropdownOption[] {
  Children.forEach(children, (child) => {
    if (!isValidElement<{ children?: ReactNode; value?: string | number; label?: string; disabled?: boolean }>(child)) return;
    if (child.type === 'optgroup') collect(child.props.children, child.props.label, out);
    else if (child.type === 'option') {
      const label = textOf(child.props.children);
      out.push({ value: String(child.props.value ?? label), label, group, disabled: child.props.disabled });
    } else collect(child.props.children, group, out);
  });
  return out;
}

// Layout classes from the old <select> are kept on the wrapper; its look
// (border, padding, colours) comes from the themed dropdown itself.
const LAYOUT = /^(?:[a-z0-9]+:)*(?:w-|min-w-|max-w-|flex-|col-span|row-span|shrink|grow|basis-|self-|order-|m[trblxy]?-|-m[trblxy]?-|hidden$|block$|inline|sr-only)/;

/**
 * Drop-in for a controlled native <select>: same `value`, `onChange(e)` with
 * `e.target.value`, and <option>/<optgroup> children — rendered as the site's
 * themed dropdown instead of the phone's full-screen picker.
 */
export default function Select({
  value,
  onChange,
  children,
  className = '',
  disabled,
  id,
  'aria-label': ariaLabel,
  placeholder,
}: {
  value: string | number | null | undefined;
  onChange: (e: { target: { value: string }; currentTarget: { value: string } }) => void;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  id?: string;
  'aria-label'?: string;
  placeholder?: string;
}) {
  const options = collect(children);
  const v = value == null ? '' : String(value);
  const layout = className.split(/\s+/).filter((c) => LAYOUT.test(c)).join(' ');
  const big = /(^|\s)(?:[a-z]+:)?min-h-1[2-9]/.test(className) || /(^|\s)py-3/.test(className);
  return (
    <Dropdown
      id={id}
      label={ariaLabel ?? options.find((o) => o.value === '')?.label ?? 'বেছে নিন'}
      value={v}
      options={options}
      disabled={disabled}
      compact={!big}
      placeholder={placeholder ?? options[0]?.label}
      className={layout}
      onChange={(nv) => onChange({ target: { value: nv }, currentTarget: { value: nv } })}
    />
  );
}
