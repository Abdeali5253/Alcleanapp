import type { Product } from "../types/storefront";

const genericCollections = new Set([
  "all",
  "cleaning-chemicals",
  "cleaning-equipment",
  "corporate",
  "corporate-chemicals",
  "top-cleaning-chemicals",
  "top-cleaning-equipments",
]);

function tokens(value: string): string[] {
  return value
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((token) => token.length > 1 && !/^\d+$/.test(token))
    .map((token) => (token.length > 3 && token.endsWith("s") ? token.slice(0, -1) : token));
}

function productKey(product: Product): string {
  return (product.handle || product.id).split("?")[0].toLocaleLowerCase();
}

export function relatedCollectionHandles(product: Product, limit = 2): string[] {
  const titleTokens = new Set(tokens(product.title));
  return [...new Set(product.collections)]
    .filter((handle) => handle && !genericCollections.has(handle.toLocaleLowerCase()))
    .map((handle, index) => {
      const collectionTokens = tokens(handle);
      const overlap = collectionTokens.filter((token) => titleTokens.has(token)).length;
      const merchandisingPenalty = /(?:^|-)(?:top|home|page)(?:-|$)/.test(handle) ? 25 : 0;
      return {
        handle,
        index,
        score: overlap * 100 + Math.min(collectionTokens.length, 8) - merchandisingPenalty,
      };
    })
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .slice(0, limit)
    .map((entry) => entry.handle);
}

export function mergeCartRecommendations(
  cartProducts: Product[],
  relatedGroups: Product[][],
  generalProducts: Product[],
  limit = 6,
): Product[] {
  const excluded = new Set(cartProducts.map(productKey));
  const selected: Product[] = [];
  const seen = new Set(excluded);
  const add = (product: Product | undefined) => {
    if (!product || !product.inStock) return;
    const key = productKey(product);
    if (!key || seen.has(key)) return;
    seen.add(key);
    selected.push(product);
  };

  // Round-robin the related groups so a multi-item cart receives suggestions
  // for every product instead of six recommendations for only its first line.
  const longestGroup = Math.max(0, ...relatedGroups.map((group) => group.length));
  for (let index = 0; index < longestGroup && selected.length < limit; index += 1) {
    for (const group of relatedGroups) {
      add(group[index]);
      if (selected.length >= limit) break;
    }
  }

  for (const product of generalProducts) {
    add(product);
    if (selected.length >= limit) break;
  }
  return selected;
}
