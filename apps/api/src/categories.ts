import type { ParsedRow } from "./import-parser";

export const categoryGroups = [
  {
    name: "Żywność",
    color: "#3D7A68",
    children: [
      "Spożywcze",
      "Nabiał",
      "Pieczywo",
      "Mięso i ryby",
      "Warzywa i owoce",
      "Papierosy",
      "Alkohol",
      "Inna żywność",
    ],
  },
  {
    name: "Mieszkanie",
    color: "#536D82",
    children: ["Kredyt hipoteczny", "Czynsz i wynajem", "Meble i wyposażenie", "Remont", "Ogród"],
  },
  {
    name: "Transport",
    color: "#C58B43",
    children: ["Bilety i komunikacja", "Taksówki", "Rower", "Inny transport"],
  },
  {
    name: "Samochód",
    color: "#A26A3D",
    children: ["Paliwo", "Parkowanie", "Serwis i części", "OC i AC", "Opłaty drogowe"],
  },
  { name: "Zdrowie", color: "#A55757", children: ["Lekarstwa", "Lekarz", "Ubezpieczenie zdrowotne"] },
  {
    name: "Rozrywka",
    color: "#765B8E",
    children: [
      "Restauracje i puby",
      "Filmy i gry",
      "Kino i teatr",
      "Podróże i wakacje",
      "Hobby",
      "Subskrypcje",
    ],
  },
  {
    name: "Zakupy",
    color: "#8C6A52",
    children: [
      "Chemia",
      "Odzież",
      "Obuwie",
      "Elektronika",
      "Kosmetyki",
      "Gazety i czasopisma",
      "Inne zakupy",
    ],
  },
  {
    name: "Rachunki",
    color: "#4E777D",
    children: ["Prąd", "Gaz", "Internet", "Telefon", "Woda", "Ubezpieczenie"],
  },
  {
    name: "Dzieci i edukacja",
    color: "#B07A72",
    children: ["Przedszkole i opiekunka", "Edukacja i rozwój", "Zabawki"],
  },
  {
    name: "Osobiste",
    color: "#7F6D91",
    children: ["Wygląd", "Sport", "Zwierzęta", "Ubezpieczenie na życie"],
  },
  { name: "Podatki", color: "#6E7780", children: ["VAT", "ZUS", "Inne podatki i opłaty"] },
  { name: "Przychody", color: "#2E735D", children: ["Pensja", "Premia", "Sprzedaż", "Inne przychody"] },
  { name: "Inne", color: "#777F79", children: ["Inne kategorie"] },
] as const;

function searchText(value: string) {
  return value
    .toLowerCase()
    .replace(/ł/gu, "l")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .replace(/[^a-z0-9]+/gu, " ")
    .trim();
}

export function suggestedCategory(
  row: ParsedRow,
  categories: Array<{ id: string; name: string; parentId: string | null }>,
) {
  const byName = (name: string) =>
    categories.find((category) => searchText(category.name) === searchText(name))?.id;
  const bank = searchText(row.bankCategory ?? "");
  const description = searchText([row.description, row.counterparty].join(" "));
  const bankMap: Array<[RegExp, string]> = [
    [/wynagrodzen|pensj/u, "Pensja"],
    [/wplyw|przychod/u, "Inne przychody"],
    [/zywnosc|spozyw|sklep|supermarket/u, "Spożywcze"],
    [/sport/u, "Sport"],
    [/hobby/u, "Hobby"],
    [/samochod|motoryzac/u, "Paliwo"],
    [/transport/u, "Inny transport"],
    [/edukac/u, "Edukacja i rozwój"],
    [/rozrywk/u, "Filmy i gry"],
    [/zdrow/u, "Lekarz"],
    [/rachunk|media/u, "Inne kategorie"],
  ];
  for (const [pattern, name] of bankMap) if (pattern.test(bank)) return byName(name);
  const keywords: Array<[RegExp, string]> = [
    [/lidl|kaufland|biedronka|aldi|auchan|carrefour|zabka|dino|netto/u, "Spożywcze"],
    [/orlen|shell|bp |circle k|paliwo/u, "Paliwo"],
    [/netflix|spotify|disney|hbo/u, "Subskrypcje"],
    [/apteka|lekarstw/u, "Lekarstwa"],
    [/internet|netico/u, "Internet"],
    [/telefon|njumobile|orange|play|plus gsm/u, "Telefon"],
    [/akademia|szkola|uczelnia/u, "Edukacja i rozwój"],
    [/kino|cinema/u, "Kino i teatr"],
    [/restaurac|mcdonald|kfc|pizza/u, "Restauracje i puby"],
    [/uber|bolt|taxi/u, "Taksówki"],
    [/wynagrodzen|wyplata pensj/u, "Pensja"],
  ];
  for (const [pattern, name] of keywords) if (pattern.test(description)) return byName(name);
  if (Number(row.amount) > 0) return byName("Inne przychody");
  return byName("Inne kategorie");
}
