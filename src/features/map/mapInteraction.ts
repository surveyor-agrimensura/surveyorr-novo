/** Only clicks on a rendered editable feature should bypass map-level identify. */
export function isEditableFeatureHitTarget(target: Pick<Element, 'closest'>): boolean {
  return target.closest('.surveyor-editable-feature-hit-target') !== null;
}
