export type User = { id: string; name: string; email: string; role: 'owner' | 'super_admin' }
export type SocialLinks = { instagram: string; facebook: string; tiktok: string }
export type Weekday = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday'
export type OpeningHour = { day: Weekday; isClosed: boolean; open: string; close: string }
export const MENU_LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'ar', name: 'العربية' },
  { code: 'ur', name: 'اردو' },
  { code: 'zh-CN', name: '中文' },
  { code: 'hi', name: 'हिन्दी' },
  { code: 'ml', name: 'മലയാളം' },
  { code: 'ta', name: 'தமிழ்' },
  { code: 'bn', name: 'বাংলা' },
  { code: 'ne', name: 'नेपाली' },
  { code: 'fil', name: 'Filipino' },
  { code: 'fr', name: 'Français' },
  { code: 'es', name: 'Español' },
  { code: 'tr', name: 'Türkçe' },
  { code: 'fa', name: 'فارسی' },
  { code: 'de', name: 'Deutsch' },
  { code: 'id', name: 'Bahasa Indonesia' },
  { code: 'ru', name: 'Русский' },
] as const
export type MenuLanguage = typeof MENU_LANGUAGES[number]['code']
export type OrderMethod = 'dineIn' | 'takeaway' | 'delivery'
export type RestaurantOrderSettings = {
  dineIn: boolean
  takeaway: boolean
  delivery: boolean
  deliveryCharge: number
}
export const PUBLIC_MENU_THEMES = [
  { id: 'garden', name: 'Garden', description: 'Botanical greens and soft editorial details.' },
  { id: 'bistro', name: 'Bistro', description: 'Warm brasserie tones with a classic feel.' },
  { id: 'studio', name: 'Studio', description: 'Minimal, crisp and quietly modern.' },
  { id: 'market', name: 'Market', description: 'Fresh color and lively market energy.' },
  { id: 'luxe', name: 'Luxe', description: 'Refined charcoal, cream and gold accents.' },
  { id: 'retro', name: 'Retro', description: 'A bold, playful diner-inspired look.' },
] as const
export type PublicMenuTheme = typeof PUBLIC_MENU_THEMES[number]['id']
export type PublicMenuColorMode = 'light' | 'dark'
export type RestaurantTable = { _id: string; label?: string; number?: number }
export type Restaurant = {
  _id: string
  name: string
  logo: string
  heroImages?: string[]
  slug: string
  about?: string
  address: string
  whatsappNumber: string
  socialLinks?: SocialLinks
  openingHours?: OpeningHour[]
  announcement?: string
  hasActiveCoupons?: boolean
  currency: string
  orderSettings?: RestaurantOrderSettings
  status?: 'active' | 'paused'
  tables?: RestaurantTable[]
  menuSettings: {
    showUnavailable: boolean
    supportedLanguages?: MenuLanguage[]
    theme?: PublicMenuTheme
    colorMode?: PublicMenuColorMode
  }
}
export type ManagedRestaurant = Restaurant & {
  owner: { _id: string; name: string; email: string } | null
  publicUrl: string
  createdAt: string
}
export type AdminStats = { restaurants: number; active: number; paused: number; owners: number; menuItems: number }
export type Category = { _id: string; name: string; isActive: boolean; sortOrder: number }
export type Subcategory = { _id: string; categoryId: string; name: string; isActive: boolean }
export type MenuItem = {
  _id: string
  name: string
  description: string
  price: number
  discountedPrice?: number | null
  image: string
  isAvailable: boolean
  categoryId: string
  subcategoryId: string | null
  variants?: MenuItemOption[]
  addons?: MenuItemOption[]
}
export type MenuItemOption = { _id: string; name: string; price: number }
export type Coupon = {
  _id: string
  code: string
  discountType: 'fixed' | 'percentage'
  discountAmount: number
  minOrderValue: number
  expiryDate: string
  isActive: boolean
  createdAt: string
}
export type DashboardStats = { categories: number; subcategories: number; items: number; availableItems: number }
export type OwnerDashboardOverview = DashboardStats & {
  restaurant: Restaurant
  publicUrl: string
  recentItems: MenuItem[]
  recentCategories: Pick<Category, '_id' | 'name'>[]
}
export type AdminDashboardOverview = AdminStats & { recentRestaurants: ManagedRestaurant[] }
export type View = 'overview' | 'menu' | 'categories' | 'restaurant' | 'qr' | 'tables'
export type AdminView = 'overview' | 'restaurants' | 'owners'
export type ApiRestaurantResponse = { restaurant: Restaurant; publicUrl: string }
export type CategoriesResponse = { categories: Category[]; subcategories: Subcategory[] }
export type ItemsResponse = { items: MenuItem[] }
export type IconName = 'grid' | 'menu' | 'layers' | 'store' | 'users' | 'qr' | 'plus' | 'arrow' | 'search' | 'edit' | 'trash' | 'close' | 'check' | 'external' | 'camera' | 'leaf' | 'bag' | 'minus' | 'phone' | 'pin' | 'clock' | 'instagram' | 'facebook' | 'tiktok' | 'logout'

export const WEEK_DAYS: { id: Weekday; label: string }[] = [
  { id: 'monday', label: 'Monday' },
  { id: 'tuesday', label: 'Tuesday' },
  { id: 'wednesday', label: 'Wednesday' },
  { id: 'thursday', label: 'Thursday' },
  { id: 'friday', label: 'Friday' },
  { id: 'saturday', label: 'Saturday' },
  { id: 'sunday', label: 'Sunday' },
]

export const CURRENT_YEAR = new Date().getFullYear()
