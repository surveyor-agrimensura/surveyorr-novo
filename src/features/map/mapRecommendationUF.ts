export type MunicipalityLookupState = 'idle' | 'checking' | 'confirmed' | 'manual';

/** A confirmed imported geometry defines the recommendation jurisdiction over the entry map. */
export function mapRecommendationUF(
  entryUF: string | undefined,
  projectUF: string | undefined,
  lookupState: MunicipalityLookupState,
): string | undefined {
  if (lookupState === 'confirmed' && projectUF) return projectUF;
  return entryUF || projectUF;
}
