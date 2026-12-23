export function slugifyClienteNombre(nombre: string): string {
  return (
    nombre
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "cliente"
  );
}

export function getClientePathSegment(cliente: { nombre: string }): string {
  return slugifyClienteNombre(cliente.nombre);
}

export function getClienteVerPath(cliente: { nombre: string }): string {
  return `/kore/clientes/ver/${getClientePathSegment(cliente)}`;
}

export function matchClienteFromPathSegment<T extends { id: string; nombre: string }>(
  clientes: T[],
  segment: string,
  preferredId?: string | null,
): T | undefined {
  const byId = clientes.find((c) => c.id === segment);
  if (byId) return byId;

  const slugMatches = clientes.filter(
    (c) => getClientePathSegment(c) === segment,
  );
  if (slugMatches.length === 1) return slugMatches[0];
  if (slugMatches.length > 1) {
    return (
      (preferredId ? slugMatches.find((c) => c.id === preferredId) : undefined) ??
      slugMatches[0]
    );
  }

  return undefined;
}
