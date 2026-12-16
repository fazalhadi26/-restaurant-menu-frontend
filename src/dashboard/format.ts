import type { MenuItem, RestaurantTable } from './types'

function formatAmount(value: number) {
  return new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
}

export function formatPrice(value: number, currency: string) {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(value) } catch { return `${currency} ${formatAmount(value)}` }
}

export function getMenuItemPrice(item: Pick<MenuItem, 'price' | 'discountedPrice'>) {
  return item.discountedPrice ?? item.price
}

export function getTableLabel(table: RestaurantTable) {
  return table.label?.trim().replace(/\s+/g, ' ') || (table.number == null ? `Table-${table._id.slice(-4)}` : String(table.number))
}
