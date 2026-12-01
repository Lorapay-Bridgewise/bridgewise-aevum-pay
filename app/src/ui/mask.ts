import { useApp } from '../state/store';

/** The eye button: when amounts are hidden, every amount on screen shows as dots. */
export const HIDDEN = '••••';

export function useMask(): (money: string) => string {
  const hide = useApp(s => !!s.settings.hideAmounts);
  return money => (hide ? HIDDEN : money);
}
