/* Venue menus for Hot Reload meetups. Each attendee picks one drink
   and one food item; the event covers up to `maxTotal` soles per person. Items
   that cannot pair with anything under that cap are left out. */

import type { HotReloadEdition } from "@/lib/hot-reload"
import { hotReloadCopy } from "@/lib/hot-reload-copy"
import type { Locale } from "@/lib/i18n"
import { clamoreTranslations, donSalazarTranslations, type MenuTranslations } from "@/lib/event-menu-copy"

export type MenuItem = {
  id: string
  name: string
  description: string
  price: number
  category: string
}

export type EventMenu = {
  currency: string
  maxTotal: number
  drinks: MenuItem[]
  foods: MenuItem[]
  translations: MenuTranslations
}

const drinks: MenuItem[] = [
  { id: "espresso", name: "Espresso", description: "Un shot de sabor intenso.", price: 8, category: "Calientes" },
  { id: "espresso-doble", name: "Espresso doble", description: "Doble shot intenso.", price: 11, category: "Calientes" },
  { id: "americano", name: "Americano", description: "Espresso y agua caliente.", price: 11, category: "Calientes" },
  { id: "macchiato", name: "Macchiato", description: "Espresso con un toque de espuma.", price: 11, category: "Calientes" },
  { id: "cortado", name: "Cortado", description: "Espresso con un toque de leche.", price: 11, category: "Calientes" },
  { id: "cappuccino", name: "Cappuccino", description: "Espresso, leche y espuma densa.", price: 13, category: "Calientes" },
  { id: "latte", name: "Latte", description: "Espresso suave con mucha leche.", price: 13, category: "Calientes" },
  { id: "flat-white", name: "Flat white", description: "Espresso y microespuma suave.", price: 14, category: "Calientes" },
  { id: "stumpy", name: "Stumpy", description: "Espresso con poca microespuma, concentrado.", price: 14, category: "Calientes" },
  { id: "mocaccino", name: "Mocaccino", description: "Espresso, leche y chocolate.", price: 15, category: "Calientes" },
  { id: "white-cappuccino", name: "White cappuccino", description: "Cappuccino con vainilla.", price: 16, category: "Calientes" },
  { id: "pink-cappuccino", name: "Pink cappuccino", description: "Cappuccino con fresa.", price: 16, category: "Calientes" },
  { id: "black-cappuccino", name: "Black cappuccino", description: "La especialidad de la casa.", price: 18, category: "Calientes" },
  { id: "ceremonia", name: "Ceremonia del café", description: "Café de finca por V60, Origami, Chemex, Aeropress o Press2Go.", price: 20, category: "Calientes" },
  { id: "americano-frio", name: "Americano frío", description: "Americano con hielo.", price: 12, category: "Fríos" },
  { id: "orange-coffee", name: "Orange coffee", description: "Jugo de naranja con doble cold drip.", price: 16, category: "Fríos" },
  { id: "iced-cappuccino", name: "Iced cappuccino", description: "Espresso, leche y hielo.", price: 17, category: "Fríos" },
  { id: "cold-drip", name: "Cold drip", description: "Filtrado en frío por 8 horas.", price: 17, category: "Fríos" },
  { id: "frappe-don-salazar", name: "Frappe Don Salazar", description: "Un frappe de especialidad.", price: 17, category: "Fríos" },
  { id: "sparkling-clasico", name: "Sparkling coffee clásico", description: "Limón, café y ginger ale.", price: 17, category: "Fríos" },
  { id: "iced-white-cappuccino", name: "Iced white cappuccino", description: "Con vainilla y hielo.", price: 18, category: "Fríos" },
  { id: "iced-pink-cappuccino", name: "Iced pink cappuccino", description: "Con fresa y hielo.", price: 18, category: "Fríos" },
  { id: "frappe-oreo", name: "Frappe de Oreo", description: "Frappe de Oreo de especialidad.", price: 18, category: "Fríos" },
  { id: "sparkling-maracumango", name: "Sparkling maracumango", description: "Maracuyá, mango, limón, café y ginger ale.", price: 19, category: "Fríos" },
  { id: "iced-black-cappuccino", name: "Iced black cappuccino", description: "La especialidad, en frío.", price: 20, category: "Fríos" },
  { id: "sparkling-dragon", name: "Sparkling dragon coffee", description: "Frutos rojos, limón, café y ginger ale.", price: 20, category: "Fríos" },
  { id: "jugo-naranja", name: "Jugo de naranja", description: "Naranja exprimida al momento.", price: 12, category: "Sin café" },
  { id: "alivio", name: "Alivio Don Salazar", description: "Infusión de hierbas digestiva.", price: 12, category: "Sin café" },
  { id: "amor-jamaica", name: "Amor de Jamaica", description: "Infusión caliente de flor de jamaica.", price: 12, category: "Sin café" },
  { id: "evian-gas", name: "Agua Evian con gas", description: "330 ml.", price: 13, category: "Sin café" },
  { id: "evian", name: "Agua Evian sin gas", description: "500 ml.", price: 13, category: "Sin café" },
  { id: "chocolate", name: "Chocolate caliente", description: "Chocolate derretido y leche.", price: 15, category: "Sin café" },
  { id: "orange-fizz", name: "Orange fizz", description: "Burbujeante de naranja.", price: 15, category: "Sin café" },
  { id: "tropical-fizz", name: "Tropical fizz", description: "Burbujeante de frutas tropicales.", price: 15, category: "Sin café" },
  { id: "cerveza", name: "Cerveza Sol de la Finca", description: "Artesanal de la casa.", price: 25, category: "Sin café" },
]

const foods: MenuItem[] = [
  { id: "galletas", name: "Galletas chocochip", description: "Grande y suave.", price: 7, category: "Dulces" },
  { id: "brownie", name: "Brownie", description: "Con fudge casero.", price: 9, category: "Dulces" },
  { id: "queque", name: "Queque artesanal", description: "Sabor según disponibilidad.", price: 12, category: "Dulces" },
  { id: "muffin-chocolate", name: "Muffin triple chocolate", description: "Cacao intenso.", price: 12, category: "Dulces" },
  { id: "muffin-queso", name: "Muffin de queso y arándanos", description: "Queso crema y arándanos.", price: 12, category: "Dulces" },
  { id: "galleton-nutella", name: "Galletón de Nutella", description: "Relleno de Nutella.", price: 12, category: "Dulces" },
  { id: "torta-chocolate", name: "Torta de chocolate", description: "Simplemente deliciosa.", price: 18, category: "Dulces" },
  { id: "affogato", name: "Affogato Don Salazar", description: "Helado de vainilla con espresso.", price: 18, category: "Dulces" },
  { id: "cheesecake-maracumango", name: "Cheesecake maracumango", description: "Maracuyá, mango y coco.", price: 18, category: "Dulces" },
  { id: "cheesecake-frutos-rojos", name: "Cheesecake frutos rojos", description: "Frutos rojos frescos.", price: 18, category: "Dulces" },
  { id: "carrot-cake", name: "Carrot cake", description: "Magnífico.", price: 19, category: "Dulces" },
  { id: "waffles", name: "Waffles de la finca", description: "Arándanos, fresa y miel.", price: 24, category: "Dulces" },
  { id: "empanada-carne", name: "Empanada de carne prime", description: "Carne jugosa de res.", price: 12, category: "Salados" },
  { id: "empanada-bechamel", name: "Empanada bechamel", description: "Pollo, champiñones y bechamel.", price: 12, category: "Salados" },
  { id: "empanada-napolitana", name: "Empanada napolitana", description: "Tomate, mozzarella, jamón y albahaca.", price: 12, category: "Salados" },
  { id: "empanada-cheeseburger", name: "Empanada cheese burger", description: "Carne y queso estilo hamburguesa.", price: 14, category: "Salados" },
  { id: "sandwich-pollo", name: "Sándwich de pollo", description: "Pollo con mayonesa casera.", price: 15, category: "Salados" },
  { id: "croissant-mixto", name: "Croissant mixto", description: "Jamón y queso cajamarquino.", price: 17, category: "Salados" },
  { id: "mini-churros", name: "5 mini churros", description: "Rellenos de queso y jamón.", price: 18, category: "Salados" },
  { id: "croissant-pollo", name: "Croissant de pollo", description: "Pollo con mayonesa casera.", price: 20, category: "Salados" },
  { id: "toston", name: "Tostón con palta y pollo", description: "Pan campesino, palta y pollo.", price: 24, category: "Salados" },
  { id: "focaccia-capresse", name: "Focaccia capresse", description: "Tomate, mozzarella y albahaca.", price: 24, category: "Salados" },
]

const clamoreDrinks: MenuItem[] = [
  { id: "espresso", name: "Espresso", description: "Shot de espresso de especialidad.", price: 8, category: "Calientes" },
  { id: "cortado", name: "Cortado", description: "Espresso con un toque de leche.", price: 9, category: "Calientes" },
  { id: "americano", name: "Americano", description: "Espresso con agua caliente.", price: 9, category: "Calientes" },
  { id: "flat-white", name: "Flat white", description: "Espresso con microespuma suave.", price: 10, category: "Calientes" },
  { id: "cappuccino", name: "Cappuccino", description: "Espresso, leche y espuma cremosa.", price: 12, category: "Calientes" },
  { id: "latte", name: "Latte", description: "Espresso suave con leche vaporizada.", price: 13, category: "Calientes" },
  { id: "mochaccino", name: "Mochaccino", description: "Espresso, leche y chocolate.", price: 16, category: "Calientes" },
  { id: "americano-on-the-rocks", name: "Americano on the rocks", description: "Espresso con agua fría y hielo.", price: 11, category: "Fríos" },
  { id: "iced-latte", name: "Iced latte", description: "Espresso con leche fría y hielo.", price: 15, category: "Fríos" },
  { id: "cold-brew-clasico", name: "Cold brew clásico", description: "Extracción al frío de café de especialidad.", price: 17, category: "Fríos" },
  { id: "cold-brew-tomillo-maracuya", name: "Cold brew tomillo y maracuyá", description: "Extracción al frío con tomillo y maracuyá.", price: 19, category: "Fríos" },
  { id: "frappe-clasico", name: "Frappé clásico", description: "Frappé clásico de café.", price: 19, category: "Fríos" },
  { id: "agua-sin-gas", name: "Agua sin gas", description: "Botella de agua sin gas.", price: 7, category: "Sin café" },
  { id: "te-negro-cuzco", name: "Té negro orgánico - Cuzco", description: "Infusión de té negro orgánico del Cusco.", price: 9, category: "Sin café" },
  { id: "limonada-clasica", name: "Limonada clásica", description: "Limonada fresca tradicional.", price: 12, category: "Sin café" },
  { id: "jugo-pina-naranja", name: "Jugo de piña y naranja", description: "Jugo natural de piña y naranja.", price: 15, category: "Sin café" },
  { id: "chocolate-caliente", name: "Chocolate caliente", description: "Chocolate caliente con leche.", price: 16, category: "Sin café" },
]

const clamoreFoods: MenuItem[] = [
  { id: "croissant-mantequilla", name: "Croissant de mantequilla", description: "Clásico croissant hojaldrado de mantequilla.", price: 10, category: "Dulces" },
  { id: "cake-arandanos-limon", name: "Cake de arándanos y limón", description: "Porción de queque de arándanos y limón.", price: 13, category: "Dulces" },
  { id: "croissant-pistacho", name: "Croissant de pistacho", description: "Croissant relleno de pistacho.", price: 16, category: "Dulces" },
  { id: "quesito-cake", name: "Quesito-Cake", description: "Cheesecake estilo Nueva York, galleta crujiente y compota de frutos rojos.", price: 20, category: "Dulces" },
  { id: "empanada-cuatro-quesos", name: "Empanada de cuatro quesos", description: "Empanada horneada rellena de cuatro quesos.", price: 13, category: "Salados" },
  { id: "empanada-cuadril", name: "Empanada de cuadril", description: "Empanada horneada rellena de colita de cuadril.", price: 15, category: "Salados" },
  { id: "quiche-espinaca-acelga", name: "Quiche de espinaca y acelga", description: "Huevo y pangrattato.", price: 18, category: "Salados" },
  { id: "triple-clamore", name: "Triple Clamore", description: "Brioche de camote, huevo, tocino, palta y mayonesa.", price: 22, category: "Salados" },
  { id: "butifarra", name: "Butifarra", description: "Pan francés, jamón del país, salsa criolla, lechuga y crema de ají.", price: 22, category: "Salados" },
]

export const eventMenus: Record<string, EventMenu> = {
  "don-salazar": { currency: "PEN", maxTotal: 32, drinks, foods, translations: donSalazarTranslations },
  clamore: { currency: "PEN", maxTotal: 32, drinks: clamoreDrinks, foods: clamoreFoods, translations: clamoreTranslations },
}

export function getEventMenu(edition: HotReloadEdition) {
  return edition.menu ? eventMenus[edition.menu] : undefined
}

export function findDrink(menu: EventMenu, id: string) {
  return menu.drinks.find(item => item.id === id)
}

export function findFood(menu: EventMenu, id: string) {
  return menu.foods.find(item => item.id === id)
}

export function fitsBudget(menu: EventMenu, drink: MenuItem, food: MenuItem) {
  return drink.price + food.price <= menu.maxTotal
}

const categoryKeys = { Calientes: "hot", Fríos: "cold", "Sin café": "other", Dulces: "sweet", Salados: "savory" } as const

export function localizedEventMenu(menu: EventMenu, locale: Locale) {
  const words = locale === "es" ? undefined : menu.translations[locale]
  const translate = (item: MenuItem): MenuItem => {
    const text = words?.[item.id]
    const category = categoryKeys[item.category as keyof typeof categoryKeys]
    return { ...item, name: text?.[0] ?? item.name, description: text?.[1] ?? item.description,
      category: category ? hotReloadCopy[locale][category] : item.category }
  }
  return { currency: menu.currency, maxTotal: menu.maxTotal, drinks: menu.drinks.map(translate), foods: menu.foods.map(translate) }
}

export type LocalizedEventMenu = ReturnType<typeof localizedEventMenu>
