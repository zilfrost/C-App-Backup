/**
 * cn() — className merge utility
 *
 * Combines clsx (conditional class joining) and tailwind-merge (conflict resolution).
 * Both `clsx` and `tailwind-merge` are runtime dependencies listed in package.json.
 *
 * Usage:
 *   cn('px-2 py-1', isActive && 'bg-primary', className)
 *   cn('text-sm', 'text-base')  // → 'text-base'  (tailwind-merge resolves conflict)
 */

import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * Merge Tailwind CSS class strings with conflict resolution.
 *
 * @param inputs - Any number of class values: strings, arrays, objects, falsy values.
 * @returns A single merged class string with Tailwind conflicts resolved.
 *
 * @example
 * cn('px-2 py-1 bg-red-500', 'bg-blue-500') // → 'px-2 py-1 bg-blue-500'
 * cn('text-sm', isLarge && 'text-lg')
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
