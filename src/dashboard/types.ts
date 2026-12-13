export type User = { id: string; name: string; email: string; role: 'owner' | 'super_admin' }
export type SocialLinks = { instagram: string; facebook: string; tiktok: string }
export type Weekday = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday'
export type OpeningHour = { day: Weekday; isClosed: boolean; open: string; close: string }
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
  currency: string
  status?: 'active' | 'paused'
  menuSettings: { showUnavailable: boolean }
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
  image: string
  isAvailable: boolean
  categoryId: string
  subcategoryId: string | null
}
export type DashboardStats = { categories: number; subcategories: number; items: number; availableItems: number }
export type View = 'overview' | 'menu' | 'categories' | 'restaurant' | 'qr'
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
