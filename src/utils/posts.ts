import { getCollection, type CollectionEntry } from 'astro:content';
import type { Accent } from './format';

export type BlogPost = CollectionEntry<'blog'>;

/**
 * Aturan warna otomatis:
 * artikel nomor ganjil memakai clay, nomor genap memakai sage.
 */
export function accentForArticleNumber(articleNumber: number): Accent {
  return articleNumber % 2 === 1 ? 'clay' : 'sage';
}

/**
 * Peta nomor arsip global: artikel paling lama = nomor 1, lalu 2, dan
 * seterusnya mengikuti `pubDate` (naik). Nomor ini dipakai untuk pewarnaan
 * otomatis sekaligus untuk angka pada kartu artikel.
 */
export function articleNumberMap(
  posts: CollectionEntry<'blog'>[],
): Map<string, number> {
  const published = posts
    .filter((post) => !post.data.draft)
    .sort(
      (a, b) =>
        a.data.pubDate.valueOf() - b.data.pubDate.valueOf() ||
        a.id.localeCompare(b.id),
    );

  const numberById = new Map<string, number>();
  published.forEach((post, index) => {
    numberById.set(post.id, index + 1);
  });

  return numberById;
}

/**
 * Memberi accent otomatis untuk artikel yang punya `autoAccent: true`.
 *
 * Nomor artikel dihitung global dari urutan publikasi (naik): artikel paling
 * lama = nomor 1, lalu 2, dan seterusnya. Artikel tanpa `autoAccent` tetap
 * memakai nilai `accent` dari frontmatter, sehingga artikel lama tidak berubah.
 */
export function assignAccents(posts: CollectionEntry<'blog'>[]): BlogPost[] {
  const numberById = articleNumberMap(posts);

  return posts.map((post) => {
    const articleNumber = numberById.get(post.id);

    if (!post.data.autoAccent || articleNumber === undefined) {
      return post;
    }

    return {
      ...post,
      data: {
        ...post.data,
        accent: accentForArticleNumber(articleNumber),
      },
    };
  });
}

/** Semua artikel terbit, diurutkan dari yang terbaru, dengan accent otomatis. */
export async function getPublishedPosts(): Promise<BlogPost[]> {
  const posts = await getCollection('blog', ({ data }) => !data.draft);

  return assignAccents(posts).sort(
    (a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf(),
  );
}
