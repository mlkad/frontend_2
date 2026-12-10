const currencyFormatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'KZT', maximumFractionDigits: 0 })
const dateFormatter = new Intl.DateTimeFormat('en-GB', { year: 'numeric', month: 'short', day: '2-digit' })
const numberFormatters = new Map()

export function formatCurrency(value) {
  return currencyFormatter.format(value)
}

export function formatDate(value) {
  return dateFormatter.format(new Date(value))
}

export function formatNumber(value, digits = 0) {
  let formatter = numberFormatters.get(digits)
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits })
    numberFormatters.set(digits, formatter)
  }
  return formatter.format(value)
}
