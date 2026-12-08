import type { MetadataRoute } from 'next';

export const dynamic = 'force-dynamic';

// Nothing is indexed until launch flips ALLOW_INDEXING (plan D7).
export default function robots(): MetadataRoute.Robots {
  if (process.env.ALLOW_INDEXING === 'true') {
    return { rules: { userAgent: '*', allow: '/' } };
  }
  return { rules: { userAgent: '*', disallow: '/' } };
}
