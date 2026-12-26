// Un mismo icono para cada forma de pago y cada permiso en toda la app.

import {
  barChartOutline, beerOutline, bookOutline, cartOutline, cashOutline, clipboardOutline, closeCircleOutline, cubeOutline,
  phonePortraitOutline, pricetagOutline, walletOutline,
} from 'ionicons/icons';
import { METHODS, type PaymentMethod } from '@/models/Customer';
import type { Permission } from '@/models/Permission';
import { SALE_METHODS, type SaleMethod } from '@/models/Sale';

export const METHOD_ICONS: Record<SaleMethod, string> = { cash: cashOutline, transfer: phonePortraitOutline, credit: bookOutline };

/** Para escoger cómo se paga con ChoiceButtons */
export const methodOptions = <T extends SaleMethod>(methods: readonly T[]) =>
  methods.map((value) => ({ value, label: SALE_METHODS[value], icon: METHOD_ICONS[value] }));

export const PAYMENT_OPTIONS = methodOptions(Object.keys(METHODS) as PaymentMethod[]);

export const PERMISSION_ICONS: Record<Permission, string> = {
  'sales.create': beerOutline,
  'sales.credit': bookOutline,
  'sales.void': closeCircleOutline,
  'stock.view': cubeOutline,
  'stock.adjust': clipboardOutline,
  'products.manage': pricetagOutline,
  'purchases.create': cartOutline,
  'cash.manage': walletOutline,
  'costs.view': cashOutline,
  'reports.view': barChartOutline,
};
