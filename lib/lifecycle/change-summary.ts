import type { SignatureConfig } from '../html-generator/types';

export function generateChangeSummary(
  oldConfig: SignatureConfig,
  newConfig: SignatureConfig
): string | null {
  const changes: string[] = [];

  if (oldConfig.layout !== newConfig.layout) {
    changes.push(`Changed layout to ${newConfig.layout}`);
  }

  const oldBlockIds = new Set(oldConfig.blocks.map((b) => b.id));
  const newBlockIds = new Set(newConfig.blocks.map((b) => b.id));

  const added = newConfig.blocks.filter((b) => !oldBlockIds.has(b.id));
  const removed = oldConfig.blocks.filter((b) => !newBlockIds.has(b.id));

  if (added.length > 0) {
    changes.push(`Added ${added.length} block${added.length > 1 ? 's' : ''}`);
  }
  if (removed.length > 0) {
    changes.push(`Removed ${removed.length} block${removed.length > 1 ? 's' : ''}`);
  }

  const commonIds = oldConfig.blocks
    .filter((b) => newBlockIds.has(b.id))
    .map((b) => b.id);

  let blockConfigChanged = 0;
  for (const id of commonIds) {
    const oldBlock = oldConfig.blocks.find((b) => b.id === id)!;
    const newBlock = newConfig.blocks.find((b) => b.id === id)!;
    if (JSON.stringify(oldBlock.config) !== JSON.stringify(newBlock.config) ||
        oldBlock.enabled !== newBlock.enabled) {
      blockConfigChanged++;
    }
  }
  if (blockConfigChanged > 0) {
    changes.push(`Updated ${blockConfigChanged} block${blockConfigChanged > 1 ? 's' : ''}`);
  }

  if (JSON.stringify(oldConfig.styles) !== JSON.stringify(newConfig.styles)) {
    changes.push('Updated styles');
  }

  if (changes.length === 0) return null;
  return changes.join(', ');
}
