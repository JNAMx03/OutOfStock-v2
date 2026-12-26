// Un mismo icono para cada forma de pago en toda la app.

import { bookOutline, cashOutline, phonePortraitOutline } from 'ionicons/icons';
import type { SaleMethod } from '@/models/Sale';

export const METHOD_ICONS: Record<SaleMethod, string> = { cash: cashOutline, transfer: phonePortraitOutline, credit: bookOutline };
