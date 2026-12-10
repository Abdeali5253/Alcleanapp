import type { Product } from "../types/storefront";

function normalize(value: unknown): string {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\bdish\s*wash(?:er|ing)?\b/g, "dish wash")
    .trim();
}

function editDistance(left: string, right: string): number {
  if (left === right) return 0;
  if (!left.length) return right.length;
  if (!right.length) return left.length;

  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    const current = [leftIndex];
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      current[rightIndex] = Math.min(
        current[rightIndex - 1] + 1,
        previous[rightIndex] + 1,
        previous[rightIndex - 1] + (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[right.length];
}

function tokenScore(queryToken: string, candidateToken: string, weight: number): number {
  if (queryToken === candidateToken) return weight;
  if (candidateToken.startsWith(queryToken) || queryToken.startsWith(candidateToken)) {
    return Math.round(weight * 0.82);
  }
  if (queryToken.length < 4 || candidateToken.length < 4) return 0;
  const tolerance = Math.max(queryToken.length, candidateToken.length) >= 8 ? 2 : 1;
  return editDistance(queryToken, candidateToken) <= tolerance
    ? Math.round(weight * 0.72)
    : 0;
}

function productScore(product: Product, query: string): number {
  const normalizedQuery = normalize(query);
  const queryTokens = normalizedQuery.split(" ").filter(Boolean);
  if (!queryTokens.length) return 0;

  const title = normalize(product.title);
  const titleTokens = title.split(" ").filter(Boolean);
  const codeTokens = normalize(
    [product.sku, product.variantId, ...product.variants.map((variant) => variant.code)].join(" "),
  ).split(" ").filter(Boolean);
  const metadataTokens = normalize(
    [product.category, product.subcategory, product.productType, ...product.collections, ...product.tags].join(" "),
  ).split(" ").filter(Boolean);
  const descriptionTokens = normalize(product.description).split(" ").filter(Boolean);

  let score = title.includes(normalizedQuery) ? 180 : 0;
  for (const queryToken of queryTokens) {
    const best = Math.max(
      ...titleTokens.map((token) => tokenScore(queryToken, token, 70)),
      ...codeTokens.map((token) => tokenScore(queryToken, token, 90)),
      ...metadataTokens.map((token) => tokenScore(queryToken, token, 30)),
      ...descriptionTokens.map((token) => tokenScore(queryToken, token, 10)),
      0,
    );
    if (!best) return 0;
    score += best;
  }

  return score;
}

export function rankProductsByQuery(products: Product[], query: string): Product[] {
  const unique = new Map<string, Product>();
  for (const product of products) {
    unique.set((product.handle || product.id).split("?")[0].toLocaleLowerCase(), product);
  }

  return [...unique.values()]
    .map((product) => ({ product, score: productScore(product, query) }))
    .filter((entry) => entry.score > 0)
    .sort((left, right) =>
      right.score - left.score ||
      Number(right.product.inStock) - Number(left.product.inStock) ||
      left.product.title.localeCompare(right.product.title),
    )
    .map((entry) => entry.product);
}

/**
 * Keep strong local/fuzzy matches first, then retain the storefront search
 * endpoint's semantic results in the order supplied by the catalogue API.
 */
export function mergeProductSearchResults(
  catalogue: Product[],
  endpointResults: Product[],
  query: string,
  limit: number,
): Product[] {
  const unique = new Map<string, Product>();
  for (const product of [
    ...rankProductsByQuery(catalogue, query),
    ...endpointResults,
  ]) {
    const key = (product.handle || product.id).split("?")[0].toLocaleLowerCase();
    if (!unique.has(key)) unique.set(key, product);
  }
  return [...unique.values()].slice(0, limit);
}
