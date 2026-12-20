export function selectActiveMaterial<T extends { id: number }>(
  materials: T[] | undefined,
  selectedId: number | null,
  excludedId: number | null
) {
  const available = (materials ?? []).filter(
    material => material.id !== excludedId
  );
  if (selectedId !== null) {
    return available.find(material => material.id === selectedId) ?? available[0];
  }
  return available[0];
}
