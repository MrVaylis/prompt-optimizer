const weights = new Map<string, number>([
  ['goalClarity', 2],
  ['instructionCompleteness', 2],
  ['structuralExecutability', 2],
  ['ambiguityControl', 1],
  ['robustness', 1],
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// The permissive parser accepts either spelling. Never resolve a contradiction by guessing.
function field(record: Record<string, unknown>, key: string, alias: string): unknown {
  const primary = record[key];
  const alternate = record[alias];
  return primary != null && alternate != null && primary !== alternate
    ? undefined : primary ?? alternate;
}

/** Only an exact, valid design rubric is eligible. Never weight repaired or clamped scores. */
export function weightedDesignOverall(dimensions: unknown): number | undefined {
  let entries: [unknown, unknown][];
  if (Array.isArray(dimensions)) {
    if (dimensions.length !== weights.size) return undefined;
    entries = dimensions.map((dim: unknown) =>
      isRecord(dim) ? [field(dim, 'key', 'name'), field(dim, 'score', 'value')] : [undefined, undefined]
    );
  } else if (isRecord(dimensions)) {
    entries = Object.entries(dimensions).map(([key, dim]) =>
      [key, isRecord(dim) ? field(dim, 'score', 'value') : dim]
    );
  } else {
    return undefined;
  }

  if (entries.length !== weights.size) return undefined;
  const seen = new Set<string>();
  let total = 0;
  let totalWeight = 0;
  for (const [key, score] of entries) {
    if (typeof key !== 'string' || seen.has(key)) return undefined;
    const weight = weights.get(key);
    if (!weight || typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 100) {
      return undefined;
    }
    seen.add(key);
    total += weight * score;
    totalWeight += weight;
  }
  return Math.round(total / totalWeight);
}
