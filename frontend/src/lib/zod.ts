// Zod, set up for this app. Import `z` from here, not from 'zod'.
//
// Zod can speed itself up by building code from text. The security policy of the built pages
// forbids that, so it is switched off before any schema is made.

import { z } from 'zod';

z.config({ jitless: true });

export { z };
