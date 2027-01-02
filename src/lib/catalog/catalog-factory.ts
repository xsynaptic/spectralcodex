import type {
	CatalogCaption,
	CatalogCollectionKey,
	CatalogItem,
} from '#lib/catalog/catalog-types.ts';
import type { ComputedEntry } from '#lib/collections/collections-types.ts';

import { sortCatalogByDate } from '#lib/catalog/catalog-utils.ts';

export interface Catalog {
	all: () => ReadonlyArray<CatalogItem>;
	backlinksOf: (id: string) => Array<CatalogItem>;
	byCollection: (...collections: Array<CatalogCollectionKey>) => Array<CatalogItem>;
	getById: (id: string) => CatalogItem | undefined;
	getCaption: (id: string) => CatalogCaption | undefined;
	resolve: <T extends CatalogCollectionKey = CatalogCollectionKey>(
		entries: Array<ComputedEntry<T>>,
	) => Array<CatalogItem<T>>;
	resolveIds: (ids: ReadonlyArray<string>) => Array<CatalogItem>;
}

export function createCatalog(items: ReadonlyArray<CatalogItem>): Catalog {
	const itemsById = new Map(items.map((item) => [item.id, item] as const));

	function getById(id: string): CatalogItem | undefined {
		return itemsById.get(id);
	}

	function getCaption(id: string): CatalogCaption | undefined {
		const item = itemsById.get(id);

		if (!item) return undefined;

		return {
			id: item.id,
			title: item.title,
			titleMultilingual: item.titleMultilingual,
			url: item.url,
		};
	}

	// Every inbound link, unfiltered and uncapped; callers narrow to what they display
	function backlinksOf(id: string): Array<CatalogItem> {
		const item = itemsById.get(id);

		if (!item) return [];

		const backlinks: Array<CatalogItem> = [];

		for (const backlinkId of item.backlinks) {
			const backlink = itemsById.get(backlinkId);

			if (backlink) backlinks.push(backlink);
		}

		return backlinks.toSorted(sortCatalogByDate);
	}

	function resolve<T extends CatalogCollectionKey = CatalogCollectionKey>(
		entries: Array<ComputedEntry<T>>,
	): Array<CatalogItem<T>> {
		return resolveIds(entries.map(({ id }) => id)) as Array<CatalogItem<T>>;
	}

	function resolveIds(ids: ReadonlyArray<string>): Array<CatalogItem> {
		return ids.map((id) => {
			const item = itemsById.get(id);

			if (!item) throw new Error(`[Catalog] Catalog item for "${id}" was not found!`);

			return item;
		});
	}

	function byCollection(...collections: Array<CatalogCollectionKey>): Array<CatalogItem> {
		const collectionSet = new Set(collections);

		return items.filter((item) => collectionSet.has(item.collection));
	}

	function all(): ReadonlyArray<CatalogItem> {
		return items;
	}

	return { all, backlinksOf, byCollection, getById, getCaption, resolve, resolveIds };
}
