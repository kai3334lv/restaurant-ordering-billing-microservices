// What a restaurant's own screens show once the platform administrator has switched it off.

import { EmptyState } from '../design-system';
import { errorCode } from '../lib/api';

export const isSwitchedOff = (error: unknown) => errorCode(error) === 'RESTAURANT_UNAVAILABLE';

export function SwitchedOff() {
  return (
    <EmptyState
      title="This restaurant is switched off"
      description="Ask whoever runs the ordering service."
    />
  );
}
